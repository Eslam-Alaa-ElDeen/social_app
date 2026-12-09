import mongoose, { HydratedDocument } from "mongoose";
import { GenderEnum, RoleEnum, ProviderEnum, ProfileStatus, AccountStatusEnum} from "../../common/utils/enum";
import { Iuser } from "../../common/interface/index";
import { SALT } from "../../config/config.service";
import { Hash } from "../../common/security/hash.security";
import { Encrypt } from "../../common/security/encryption.security";

const userSchema = new mongoose.Schema<Iuser>(
    {
    fName: {
        type: String,
        min: 2,
        max: 44,
        trim: true,
        required: true,
    },
    lName: {
        type: String,
        min: 2,
        max: 44,
        trim: true,
        required: function (this: any) {
            return this.provider === ProviderEnum.SYSTEM;
        },
    },
    email: {
        type: String,
        unique: true,
        required: true,
    },
    age: {
        type: Number,
        required: function (this: any) {
            return this.provider === ProviderEnum.SYSTEM;
        },
    },
    phone: {
        type: String,
        required: false,
    },
    password: {
        type: String,
        required: function (this: any) {
            return this.provider === ProviderEnum.SYSTEM;
        },
        trim: true,
    },
    role: {
        type: String,
        enum: [RoleEnum.admin, RoleEnum.user],
        default: RoleEnum.user,
    },
    gender: {
        type: String,
        enum: [GenderEnum.female, GenderEnum.male],
        default: GenderEnum.male,
    },
    provider: {
        type: String,
        enum: ProviderEnum,
        default: ProviderEnum.SYSTEM,
    },
    fullName: {
        type: String,
        trim: true,
    },
    confirmEmail:String,
    changeCredentialTime:Date,
    image:String,
    profileStatus:{
        type:String,
        enum:ProfileStatus,
        default:ProfileStatus.public
    },
    status:{
        type:String,
        enum:AccountStatusEnum,
        default:AccountStatusEnum.active
    },
    changeStatusAt:Date,
    coverImages:[String]
    },
    {
        timestamps: true,
        strict: true,
        strictQuery: true,
    }
);

userSchema.pre("save",async function(this:HydratedDocument< Iuser & {is_new:boolean}>){
    this.is_new=this.isNew
    if(this.modifiedPaths().includes("password"))
        this.password=await Hash(this.password, SALT)
    if(this.modifiedPaths().includes("phone"))
        this.phone= await Encrypt(this.phone)

    if (this.isModified("fName") || this.isModified("lName")) {
        this.fullName = `${this.fName ?? ""} ${this.lName ?? ""}`.trim();
    }
})

userSchema.pre(["find","findOne","countDocuments"],async function(){ //findById converted to findOne
    const query:any=this.getFilter();
    if(query.paranoid!=false){
        this.setQuery({...query,status:{$ne:AccountStatusEnum.archive}})
    }
})

userSchema.pre(["updateOne","updateMany","findOneAndUpdate"],async function(){
    const query:any=this.getFilter();
    const update=this.getUpdate() as HydratedDocument<Iuser>
    
    if(update.status==AccountStatusEnum.active){
        this.setQuery({...query,status:{$eq:AccountStatusEnum.archive}})
    }else if (update.status==AccountStatusEnum.archive){
        this.setQuery({...query,status:{$ne:AccountStatusEnum.archive}})
    }

    if(!update.status && query.paranoid!=false){
        this.setQuery({...query,status:{$ne:AccountStatusEnum.archive}})
    }

    this.setUpdate({
        ...this.getUpdate(),
        ...(update.status?{changeStatusAt:new Date()}:{})
    })
})
userSchema.pre(["deleteOne","deleteMany","findOneAndDelete"],async function(){
    const query:any=this.getFilter();

    if(!query.force){
        this.setQuery({...query,status:{$eq:AccountStatusEnum.archive}})
    }

})


export const userModel =
    mongoose.models.User || mongoose.model<Iuser>("User", userSchema);
