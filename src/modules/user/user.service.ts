import { RedisInstance } from "../../DB/redis.connection.js";
import { UserRepo } from "../../DB/repositories/user.repo.js";
import mongoose, { HydratedDocument, PopulateOption, Types } from "mongoose";
import { Iuser } from "../../common/interface/user.interfasce.js";
import {
  JwtPayloadType,
  tokenService,
  TokenService,
} from "../../common/service/token.service.js";
import { ACCESS_TOKEN_EXPIRES_IN } from "../../config/config.service.js";
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from "../../common/exception/app.exception.js";
import {
  FileTypeEnum,
  LogoutTypeEnum,
  NotificationTargetEnum,
  NotificationTypeEnum,
  ProfileStatus,
} from "../../common/utils/index.js";
import {
  cloudInstance,
  CloudService,
} from "../../common/service/s3.service.js";
import { parseSort } from "../../common/utils/sort.js";
import { FollowRepo } from "../../DB/repositories/follow.repo.js";
import { FollowStatus } from "../../common/utils/enum/follow.enum.js";
import { Decrypt } from "../../common/security/encryption.security.js";
import notificationService from "../notification/notification.service.js";
import { users } from "./gql/user.fields.js";
import { ChatRepo } from "../../DB/repositories/chat.repo.js";
import { socketInstance } from "../gateway/socket.gateway.js";
const FIVE_MINUTES_IN_MS = 5 * 60 * 1000;

class UserService {
  private readonly userRepo = new UserRepo();
  private readonly cacheService = RedisInstance;
  private readonly tokenService: TokenService = tokenService;
  private readonly cloudService: CloudService = cloudInstance;
  private readonly followRepo = new FollowRepo();
  private readonly chatRepo = new ChatRepo();

  constructor() {}
  private formatUserPreview(u: any) {
    return {
      _id: u._id,
      fName: u.fName,
      lName: u.lName,
      fullName: u.fullName ?? `${u.fName ?? ""} ${u.lName ?? ""}`.trim(),
      profilePicture: u.image ?? u.profilePicture ?? null,
      profileStatus: u.profileStatus ?? ProfileStatus.public,
      isPrivate:
        (u.profileStatus ?? ProfileStatus.public) === ProfileStatus.private,
    };
  }
  async profile(user: HydratedDocument<Iuser>) {

    const followingList=await this.followRepo.find({
        followerId:user._id,
        status:FollowStatus.accepted
    })
    const followingIds=followingList.map((ele)=>ele.followingId)
    
    const friendsList=await this.followRepo.find({
        followerId:{$in:[...followingIds]},
        followingId:user._id,
        status:FollowStatus.accepted
    },{
      populate:[{path:"followerId",select:"fName lName fullName image"}]
    })

    const friends=friendsList.map(friend=>(friend.followerId))
    const groups=await this.chatRepo.find({
      participants:{$in:[user._id]},
      group:{$exists:true}
    },{
        projection: {
          group: 1,
          groupImage: 1,
          participants: 1,
          roomId: 1,
          messages: { $slice: -1 }
        },
    })
    return {
      user:{
        _id: user._id,
        name: `${user.fName} ${user.lName}`,
        email: user.email,
        gender: user.gender,
        image: user.image ?? null,
        friends:friends
      },
      groups
    };
  }

  async rotate(
    payload: JwtPayloadType,
    user: HydratedDocument<Iuser>,
    issuer: string,
  ) {
    if (!payload.iat) {
      throw new ConflictException("Invalid token payload");
    }

    const expiresInSeconds = Number(ACCESS_TOKEN_EXPIRES_IN);
    const accessExpiresIn = (payload.iat + expiresInSeconds) * 1000;
    const currentTimeWithBuffer = Date.now() + FIVE_MINUTES_IN_MS;

    if (currentTimeWithBuffer < accessExpiresIn) {
      throw new ConflictException(
        "sorry we cannot create new login credentials while current access token still within valid time range",
      );
    }

    const data = await this.tokenService.createLoginCredentials({
      user,
      issuer,
    });
    await this.tokenService.createRevokeToken(payload);
    socketInstance.closeSession(payload.jti); //the client reconnects with the new token
    return data;
  }

  async logout(
    user: HydratedDocument<Iuser>,
    payload: JwtPayloadType,
    { actions = LogoutTypeEnum.ONE }: { actions: LogoutTypeEnum },
  ) {
    switch (actions) {
      case LogoutTypeEnum.ALL: {
        user.changeCredentialTime = new Date();
        await user.save();

        const keys = await this.cacheService.keys(
          this.tokenService.userBaseRevokeTokenKey(payload),
        );
        if (keys.length > 0) {
          await this.cacheService.deleteKey(keys);
        }
        socketInstance.closeUser(user._id.toString());
        return "users logged out successfully";
      }
      case LogoutTypeEnum.ONE:
      default: {
        await this.tokenService.createRevokeToken(payload);
        socketInstance.closeSession(payload.jti);
        return "user logged out successfully";
      }
    }
  }

  async uploadProfileImage(
    user: HydratedDocument<Iuser>,
    file: Express.Multer.File,
  ): Promise<string> {
    const oldImage = user.image;
    const imageUrl = await this.cloudService.uploadAsset({
      file,
      path: `User/${user._id.toString()}/profile`,
    });
    console.log({ imageUrl });
    user.image = imageUrl;
    await user.save();
    if (oldImage?.length)
      await this.cloudService.deleteAssets({ Keys: [oldImage] });
    return imageUrl;
  }
  async uploadCoverImages(
    user: HydratedDocument<Iuser>,
    files: Express.Multer.File[],
  ): Promise<string[]> {
    const oldImage = user.image;
    const imagesUrl = await this.cloudService.uploadAssets({
      files,
      path: `User/${user._id.toString()}/cover`,
    });
    user.coverImages = imagesUrl;
    await user.save();
    console.log({ imagesUrl });
    return imagesUrl;
  }

  async updateProfile(user: HydratedDocument<Iuser>, body: Partial<Iuser>) {
    user.fName = body.fName ?? user.fName;
    user.lName = body.lName ?? user.lName;
    user.phone = body.phone ?? user.phone;
    user.age = body.age ?? user.age;

    await user.save();
    return {
      fName: user.fName,
      lName: user.lName,
      phone: user.phone,
      age: user.age,
    };
  }

  async confirmPresignedUrlUpload(
    { key, type }: { key: string; type: FileTypeEnum },
    user: HydratedDocument<Iuser>,
  ) {
    if (!key) {
      throw new BadRequestException("missing key");
    }

    const userId = key.split("/")[2];
    if (userId != user._id.toString()) {
      throw new UnauthorizedException("Not Authorized");
    }
    const fileExists = await this.cloudService.getAsset({ Key: key });
    if (!fileExists) {
      throw new NotFoundException("file don't uploaded");
    }
    if (user.image == key || user.coverImages.includes(key)) {
      throw new BadRequestException("file already exists on DB");
    }

    if (type == FileTypeEnum.profile) user.image = key;
    if (type == FileTypeEnum.cover) {
      let Precovers: string[] = Array.isArray(user.coverImages)
        ? user.coverImages
        : [];
      user.coverImages = [...Precovers, key];
    }

    await user.save();
    return key;
  }

  async getProfileById({ id }: { id: string }, user: HydratedDocument<Iuser>) {
    if (!mongoose.isValidObjectId(id)) {
      throw new BadRequestException("Invalid user id");
    }

    const targetUser = (await this.userRepo.findById(
      id,
    )) as HydratedDocument<Iuser>;
    if (!targetUser) {
      throw new NotFoundException("User not found");
    }

    const [followersCount, followingCount] = await Promise.all([
      this.followRepo.countDocuments({
        followingId: targetUser._id,
        status: FollowStatus.accepted,
      }),
      this.followRepo.countDocuments({
        followerId: targetUser._id,
        status: FollowStatus.accepted,
      }),
    ]);

    const isMe = id === user._id.toString();

    if (!isMe && targetUser.profileStatus === ProfileStatus.private) {
      const followDoc = await this.followRepo.findOne({
        followerId: user._id,
        followingId: targetUser._id,
        status: FollowStatus.accepted,
      });

      if (!followDoc) {
        return {
          fName: targetUser.fName,
          lName: targetUser.lName,
          profilePicture: targetUser.image,
          profileStatus: targetUser.profileStatus,
          followersCount,
          followingCount,
        };
      }
    }

    return {
      fName: targetUser.fName,
      lName: targetUser.lName,
      profilePicture: targetUser.image,
      age: targetUser.age,
      profileStatus: targetUser.profileStatus,
      gender: targetUser.gender,
      followersCount,
      followingCount,
    };
  }

  async search(
    {
      page,
      limit,
      search,
      populate,
      sort,
    }: {
      page?: string;
      limit?: string;
      search?: string;
      populate?: any;
      sort?: string;
    },
    user: HydratedDocument<Iuser>,
  ) {
    const filter = { _id: { $ne: user._id } };
    const { dataInfo, data } = await this.userRepo.paginate(filter, {
      page: Number(page) || 1,
      limit: Number(limit) || 10,
      search: search?.trim() || "",
      searchField: "fullName",
      sort: parseSort(sort),
      populate,
    });
    return { dataInfo, data: data.map((item) => this.formatUserPreview(item)) };
  }

  async getSuggestions(
    { page, limit }: { page?: string; limit?: string },
    user: HydratedDocument<Iuser>,
  ) {
    const followingDocs = await this.followRepo.find({ followerId: user._id });

    const excludeIds = [
      user._id,
      ...followingDocs.map((doc) => doc.followingId),
    ];

    const { dataInfo, data } = await this.userRepo.paginate(
      { _id: { $nin: excludeIds } },
      {
        page: Number(page),
        limit: Number(limit),
        sort: { createdAt: -1 },
      },
    );

    return { dataInfo, data: data.map((item) => this.formatUserPreview(item)) };
  }

  async updatePrivacy(
    { status }: { status: string },
    user: HydratedDocument<Iuser>,
  ) {
    if (status != ProfileStatus.private && status != ProfileStatus.public)
      throw new BadRequestException("status only valid on private and public");

    if (status == user.profileStatus) {
      throw new ConflictException("The status is the same on DB");
    }

    user.profileStatus =
      status == ProfileStatus.private
        ? ProfileStatus.private
        : ProfileStatus.public;
    await user.save();
    return user.profileStatus;
  }

  async requestFollow(user: HydratedDocument<Iuser>) {
    const requests = await this.followRepo.find(
      {
        followingId: user._id,
        status: FollowStatus.pending,
      },
      {
        populate: {
          path: "followerId",
          select: "fName lName image profileStatus",
        },
      },
    );

    return requests;
  }
  async acceptRequest(
    { followerId }: { followerId: string },
    user: HydratedDocument<Iuser>,
  ) {
    const request = await this.followRepo.findOneAndUpdate(
      {
        followingId: user._id,
        status: FollowStatus.pending,
        followerId,
      },
      { status: FollowStatus.accepted },
    );

    if (!request) {
      throw new NotFoundException("Follow request not found or already handled");
    }

    const follower = new Types.ObjectId(followerId);

    await notificationService.deleteNotification({
      type: NotificationTypeEnum.followRequest,
      sender: follower,
      recipient: user._id,
      target: follower,
    });

    await notificationService.makeNotification({
      type: NotificationTypeEnum.followAccepted,
      sender: user._id,
      recipient: follower,
      body: `${user.fullName} accepted your follow request`,
      target: user._id,
      targetModel: NotificationTargetEnum.user,
      title: "Request accepted",
    });
  }

  async rejectRequest(
    { followerId }: { followerId: string },
    user: HydratedDocument<Iuser>,
  ) {
    const request = await this.followRepo.findOneAndDelete({
      followingId: user._id,
      status: FollowStatus.pending,
      followerId,
    });

    if (!request) {
      throw new NotFoundException("Follow request not found or already handled");
    }

    const follower = new Types.ObjectId(followerId);

    await notificationService.deleteNotification({
      type: NotificationTypeEnum.followRequest,
      sender: follower,
      recipient: user._id,
      target: follower,
    });
  }

  ///////////////////////////////////////////

  getUserGQL = (args: any) => {
    return users.find((user) => user.id == args.id);
  };
  createUserGQL = (parent: any, args: any) => {
    users.push({
      id: args.id,
      age: args.age,
      name: args.name,
    });

    return users;
  };
}

export default new UserService();
