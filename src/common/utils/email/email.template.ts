export interface IEmailTemplateOptions {
    preheader?: string;
    title?: string;
    subtitle?: string;
    message?: string;
    name?: string;
    buttonText?: string;
    buttonUrl?: string;
    imageCid?: string;
    imageAlt?: string;
    otp?: string | number;
    otpLabel?: string;
    otpExpiry?: string;
    footerText?: string;
}

const escapeHtml = (value: string | number = ""): string =>
    String(value).replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[char]!));

export const emailTemplate = ({
    preheader = "A message from Abu-Yahya.",
    title = "Confirm email",
    subtitle = "We've got an update waiting.",
    message = "Thank you for being with us.",
    name = "",
    buttonText = "",
    buttonUrl = "",
    imageCid = "",
    imageAlt = "",
    otp = "",
    otpLabel = "Your verification code",
    otpExpiry = "",
    footerText = "If you didn't request this email, you can safely ignore it."
}: IEmailTemplateOptions = {}): string => {
    const safeName = escapeHtml(name);
    const safeTitle = escapeHtml(title);
    const safeSubtitle = escapeHtml(subtitle);
    const safeMessage = escapeHtml(message).replace(/\n/g, "<br>");
    const safePreheader = escapeHtml(preheader);
    const safeButtonText = escapeHtml(buttonText);
    const safeFooter = escapeHtml(footerText);

    let safeButtonUrl = "";
    if (buttonUrl) {
        try {
            const url = new URL(buttonUrl);
            if (url.protocol === "https:") safeButtonUrl = escapeHtml(url.href);
        } catch {
            safeButtonUrl = "";
        }
    }

    const year = new Date().getFullYear();

    const safeCid = String(imageCid).replace(/[^a-zA-Z0-9._@-]/g, "");
    const safeImageAlt = escapeHtml(imageAlt);

    const imageBlock = safeCid
        ? `
                    <!-- Featured image -->
                    <tr>
                        <td class="fade d2" style="padding: 0; font-size: 0; line-height: 0; background-color: #eceef5;">
                            <img
                                src="cid:${safeCid}"
                                alt="${safeImageAlt}"
                                width="600"
                                style="
                                    display: block;
                                    width: 100%;
                                    max-width: 600px;
                                    height: auto;
                                    border: 0;
                                    outline: none;
                                    text-decoration: none;
                                "
                            >
                        </td>
                    </tr>`
        : "";

    const otpChars = String(otp)
        .replace(/[^a-zA-Z0-9]/g, "")
        .slice(0, 10)
        .toUpperCase()
        .split("");
    const safeOtpLabel = escapeHtml(otpLabel);
    const safeOtpExpiry = escapeHtml(otpExpiry);

    const otpBlock = otpChars.length
        ? `
        <tr>
            <td class="fade d3" style="padding: 28px 0 4px;">
                <p style="margin:0 0 12px; color:#5226ea; font-size:11px; font-weight:800; letter-spacing:2px; text-transform:uppercase;">
                    ${safeOtpLabel}
                </p>
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="
                    background-color:#f5f2fd;
                    border: 1px solid #dfd6f9;
                    border-radius: 14px;
                ">
                    <tr>
                        <td style="padding: 16px 16px;">
                            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                                <tr>
                                    ${otpChars.map((c, i) => `
                                    <td class="otp-box" align="center" valign="middle" width="44" height="54" style="
                                        width: 44px;
                                        height: 54px;
                                        background-color: #ffffff;
                                        border: 1px solid #d7ccf6;
                                        border-bottom: 3px solid #7950d8;
                                        border-radius: 10px;
                                        color: #1b1050;
                                        font-family: 'Courier New', Courier, monospace;
                                        font-size: 26px;
                                        font-weight: 800;
                                        animation: popIn 0.5s ${(0.55 + i * 0.07).toFixed(2)}s cubic-bezier(.2,.9,.3,1.3) both;
                                    ">${escapeHtml(c)}</td>
                                    ${i < otpChars.length - 1 ? '<td width="8" style="width:8px; font-size:0;">&nbsp;</td>' : ""}`).join("")}
                                </tr>
                            </table>
                        </td>
                    </tr>
                </table>
                <p style="margin:14px 0 0; color:#4a5369; font-size:13px; line-height:1.7;">
                    Or copy it directly:
                    <span style="
                        display: inline-block;
                        margin-left: 6px;
                        padding: 4px 10px;
                        background-color: #f5f2fd;
                        border: 1px dashed #b89ef2;
                        border-radius: 7px;
                        color: #1b1050;
                        font-family: 'Courier New', Courier, monospace;
                        font-size: 15px;
                        font-weight: 800;
                        letter-spacing: 2px;
                        -webkit-user-select: all;
                        user-select: all;
                    ">${otpChars.map(escapeHtml).join("")}</span>
                </p>
                ${safeOtpExpiry ? `
                <p style="margin:12px 0 0; color:#656e84; font-size:12px; line-height:1.7;">
                    ${safeOtpExpiry}
                </p>` : ""}
                <p style="margin:6px 0 0; color:#8890a4; font-size:12px; line-height:1.7;">
                    Never share this code with anyone.
                </p>
            </td>
        </tr>`
        : "";

    const button = safeButtonUrl && safeButtonText
        ? `
        <tr>
            <td align="left" class="fade d3" style="padding: 30px 0 4px;">
                <!--[if mso]>
                <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" href="${safeButtonUrl}" style="height:52px;v-text-anchor:middle;width:230px;" arcsize="20%" stroke="f" fillcolor="#5226ea">
                    <w:anchorlock/>
                    <center style="color:#ffffff;font-family:Arial,sans-serif;font-size:15px;font-weight:bold;">${safeButtonText}</center>
                </v:roundrect>
                <![endif]-->
                <!--[if !mso]><!-- -->
                <a href="${safeButtonUrl}" target="_blank" class="cta" style="
                    display: inline-block;
                    background-color: #5226ea;
                    background-image: linear-gradient(110deg, #5226ea 0%, #7950d8 35%, #b85cf6 50%, #7950d8 65%, #5226ea 100%);
                    background-size: 250% 100%;
                    color: #ffffff;
                    text-decoration: none;
                    font-size: 15px;
                    font-weight: 700;
                    letter-spacing: 0.3px;
                    padding: 16px 34px;
                    border-radius: 12px;
                    box-shadow: 0 10px 24px -8px rgba(82, 38, 234, 0.55);
                ">
                    ${safeButtonText}<span class="arrow" style="display:inline-block; margin-left:10px;">&rarr;</span>
                </a>
                <!--<![endif]-->
            </td>
        </tr>`
        : "";

    return `<!DOCTYPE html>
<html lang="en" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="color-scheme" content="light only">
    <meta name="supported-color-schemes" content="light only">
    <title>${safeTitle}</title>
    <!--[if mso]>
    <noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>
    <![endif]-->
    <style>
        @keyframes riseIn {
            from { opacity: 0; transform: translateY(18px); }
            to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes cardIn {
            from { opacity: 0; transform: translateY(26px) scale(0.985); }
            to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes sheen {
            0%   { background-position: 100% 0; }
            100% { background-position: -100% 0; }
        }
        @keyframes drift {
            0%, 100% { transform: translate(0, 0); }
            50%      { transform: translate(-14px, 10px); }
        }
        @keyframes pulseDot {
            0%   { box-shadow: 0 0 0 0 rgba(184, 92, 246, 0.65); }
            70%  { box-shadow: 0 0 0 9px rgba(184, 92, 246, 0); }
            100% { box-shadow: 0 0 0 0 rgba(184, 92, 246, 0); }
        }
        @keyframes popIn {
            from { opacity: 0; transform: translateY(10px) scale(0.85); }
            to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes lineGrow {
            from { width: 0; }
            to   { width: 56px; }
        }

        .card  { animation: cardIn 0.8s cubic-bezier(.2,.8,.2,1) both; }
        .fade  { animation: riseIn 0.7s cubic-bezier(.2,.8,.2,1) both; }
        .d1 { animation-delay: 0.25s; }
        .d2 { animation-delay: 0.4s; }
        .d3 { animation-delay: 0.55s; }
        .d4 { animation-delay: 0.7s; }
        .orb   { animation: drift 9s ease-in-out infinite; }
        .dot   { animation: pulseDot 2.2s ease-out infinite; }
        .rule  { animation: lineGrow 0.9s 0.5s cubic-bezier(.2,.8,.2,1) both; }
        .cta   { animation: sheen 4.5s linear infinite; transition: transform .25s ease, box-shadow .25s ease; }
        .cta:hover { transform: translateY(-2px); box-shadow: 0 16px 30px -10px rgba(82, 38, 234, 0.72) !important; }
        .arrow { transition: transform .25s ease; }
        .cta:hover .arrow { transform: translateX(5px); }

        @media (prefers-reduced-motion: reduce) {
            .card, .fade, .orb, .dot, .rule, .cta, .otp-box { animation: none !important; }
        }
        @media only screen and (max-width: 480px) {
            .otp-box { width: 34px !important; height: 46px !important; font-size: 21px !important; }
            .px     { padding-left: 22px !important; padding-right: 22px !important; }
            .h1     { font-size: 26px !important; }
            .hero   { padding: 34px 22px 30px !important; }
        }
    </style>
</head>

<body style="margin:0; padding:0; background-color:#f3f4f9; font-family:'Segoe UI','Helvetica Neue',Helvetica,Arial,sans-serif; -webkit-text-size-adjust:100%;">

    <div style="display:none; max-height:0; overflow:hidden; opacity:0; color:transparent; mso-hide:all;">
        ${safePreheader}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;
    </div>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f3f4f9;">
        <tr>
            <td align="center" style="padding: 40px 14px;">

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="card" style="
                    max-width: 600px;
                    background-color: #ffffff;
                    border: 1px solid #dce0ea;
                    border-radius: 20px;
                    overflow: hidden;
                    box-shadow: 0 24px 60px -24px rgba(27, 16, 80, 0.28);
                ">

                    <!-- Brand gradient top accent bar -->
                    <tr>
                        <td height="4" style="height:4px; font-size:0; line-height:4px; background-color:#7950d8; background-image:linear-gradient(90deg, #5226ea 0%, #7950d8 50%, #b85cf6 100%);">&nbsp;</td>
                    </tr>

                    <!-- Hero -->
                    <tr>
                        <td class="hero" style="
                            position: relative;
                            padding: 38px 38px 34px;
                            background-color: #1b1050;
                            background-image: linear-gradient(135deg, #130b3b 0%, #1b1050 45%, #371c96 80%, #5226ea 100%);
                            overflow: hidden;
                        ">
                            <!-- Decorative orbital glows -->
                            <div class="orb" style="position:absolute; top:-75px; right:-55px; width:220px; height:220px; border-radius:50%; background:radial-gradient(circle, rgba(184,92,246,0.22) 0%, rgba(184,92,246,0.03) 70%); border:1px solid rgba(184,92,246,0.22);"></div>
                            <div class="orb" style="position:absolute; bottom:-95px; right:85px; width:160px; height:160px; border-radius:50%; background:rgba(82,38,234,0.18); border:1px solid rgba(184,92,246,0.14); animation-delay:-4s;"></div>

                            <!-- Abu-Yahya Logo pill -->
                            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="
                                position: relative;
                                background-color: rgba(255, 255, 255, 0.08);
                                border: 1px solid rgba(184, 92, 246, 0.35);
                                border-radius: 14px;
                            ">
                                <tr>
                                    <td valign="middle" style="padding: 8px 14px;">
                                        <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                                            <tr>
                                                <td valign="middle" style="line-height: 0;">
                                                    <!--[if !mso]><!-- -->
                                                    <svg width="46" height="30" viewBox="400 118 726 478" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="display:block; margin-right:10px;">
                                                        <defs>
                                                            <linearGradient id="ay-r" x1="0" y1="1" x2="1" y2="0">
                                                                <stop offset="0" stop-color="#b85cf6"/>
                                                                <stop offset="0.38" stop-color="#5226ea"/>
                                                                <stop offset="1" stop-color="#b85cf6"/>
                                                            </linearGradient>
                                                            <linearGradient id="ay-l" x1="0" y1="0" x2="0.7" y2="1">
                                                                <stop offset="0" stop-color="#5226ea"/>
                                                                <stop offset="1" stop-color="#b85cf6"/>
                                                            </linearGradient>
                                                            <mask id="ay-m" maskUnits="userSpaceOnUse" x="380" y="100" width="760" height="520">
                                                                <rect x="380" y="100" width="760" height="520" fill="#ffffff"/>
                                                                <g fill="#000000" stroke="#000000" stroke-width="40" stroke-linejoin="round">
                                                                    <circle cx="770" cy="390" r="32"/><circle cx="693" cy="412" r="25"/><circle cx="846" cy="412" r="25"/>
                                                                    <path d="M708 506C708 455 735 428 769 428C803 428 828 452 829 478C800 495 760 506 708 506Z"/>
                                                                    <path d="M631 507C631 470 660 441 708 444C697 460 693 480 693 507Z"/>
                                                                    <path d="M830 443C855 440 872 445 880 453L842 470C840 460 837 452 830 443Z"/>
                                                                </g>
                                                                <path d="M545 407C440 455 408 510 409 543C411 580 460 588 515 587C700 585 900 500 1010 425C1090 370 1117 335 1117 312C1115 275 1060 262 945 282C1035 270 1080 285 1079 318C1077 350 1030 385 965 418C860 475 690 555 520 559C465 560 442 545 442 520C442 485 490 440 545 407Z" fill="#000000" stroke="#000000" stroke-width="24"/>
                                                            </mask>
                                                        </defs>
                                                        <g mask="url(#ay-m)">
                                                            <path fill="#ffffff" d="M485 533L684 192Q697 170 722 170H816Q846 170 860 193L884 234Q862 220 834 234L768 266Q752 274 742 291L592 533Z"/>
                                                            <path fill="url(#ay-l)" d="M768 267Q802 256 834 234Q866 216 888 240L1071 562H950L796 288Q785 268 768 267Z"/>
                                                        </g>
                                                        <g fill="#ffffff">
                                                            <circle cx="770" cy="390" r="32"/><circle cx="693" cy="412" r="25"/><circle cx="846" cy="412" r="25"/>
                                                            <path d="M708 506C708 455 735 428 769 428C803 428 828 452 829 478C800 495 760 506 708 506Z"/>
                                                            <path d="M631 507C631 470 660 441 708 444C697 460 693 480 693 507Z"/>
                                                            <path d="M830 443C855 440 872 445 880 453L842 470C840 460 837 452 830 443Z"/>
                                                        </g>
                                                        <path d="M545 407C440 455 408 510 409 543C411 580 460 588 515 587C700 585 900 500 1010 425C1090 370 1117 335 1117 312C1115 275 1060 262 945 282C1035 270 1080 285 1079 318C1077 350 1030 385 965 418C860 475 690 555 520 559C465 560 442 545 442 520C442 485 490 440 545 407Z" fill="url(#ay-r)"/>
                                                        <path d="M929 139L922 188M1001 168L963 207M1030 235L984 245" stroke="#b85cf6" stroke-width="22" stroke-linecap="round"/>
                                                    </svg>
                                                    <!--<![endif]-->
                                                </td>
                                                <td valign="middle" style="color:#ffffff; font-size:19px; font-weight:800; letter-spacing:-0.3px; white-space:nowrap;">
                                                    Abu-<span style="color:#c887ff;">Yahya</span>
                                                </td>
                                                <td valign="middle" style="padding-left:10px;">
                                                    <span class="dot" style="display:inline-block; width:7px; height:7px; border-radius:50%; background:#b85cf6;"></span>
                                                </td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                            </table>

                            <p class="fade d1" style="
                                position: relative;
                                margin: 28px 0 0;
                                color: rgba(235, 224, 255, 0.78);
                                font-size: 11px;
                                font-weight: 700;
                                letter-spacing: 2.2px;
                                text-transform: uppercase;
                            ">
                                ${safePreheader}
                            </p>

                            <h1 class="fade d2 h1" style="
                                position: relative;
                                margin: 12px 0 0;
                                color: #ffffff;
                                font-size: 32px;
                                line-height: 1.25;
                                font-weight: 800;
                                letter-spacing: -0.7px;
                            ">
                                ${safeTitle}
                            </h1>
                        </td>
                    </tr>

                    ${imageBlock}

                    <!-- Body -->
                    <tr>
                        <td class="px" style="padding: 38px 38px 40px;">

                            <div class="rule" style="width:56px; height:3px; background-color:#7950d8; background-image:linear-gradient(90deg, #5226ea, #b85cf6); border-radius:3px; margin-bottom:26px; font-size:0; line-height:3px;">&nbsp;</div>

                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">

                                ${safeName ? `
                                <tr>
                                    <td class="fade d1" style="padding-bottom: 8px; color:#161b2c; font-size:17px; font-weight:700; line-height:1.5;">
                                        Hi ${safeName},
                                    </td>
                                </tr>` : ""}

                                <tr>
                                    <td class="fade d2" style="padding-bottom: 14px; color:#2e354d; font-size:16px; font-weight:500; line-height:1.75;">
                                        ${safeSubtitle}
                                    </td>
                                </tr>

                                <tr>
                                    <td class="fade d3" style="
                                        padding: 12px 16px;
                                        background-color: #f8f7fe;
                                        border-left: 3px solid #7950d8;
                                        border-radius: 0 10px 10px 0;
                                        color: #4a5369;
                                        font-size: 14.5px;
                                        line-height: 1.85;
                                    ">
                                        ${safeMessage}
                                    </td>
                                </tr>

                                ${otpBlock}

                                ${button}

                            </table>

                            <p class="fade d4" style="margin: 34px 0 0; color:#656e84; font-size:12px; line-height:1.8;">
                                ${safeFooter}
                            </p>
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td align="center" style="padding: 24px 24px 26px; background-color:#eceef5; border-top:1px solid #dce0ea;">
                            <p style="margin:0 0 6px; color:#161b2c; font-size:14px; font-weight:800; letter-spacing:-0.2px;">
                                Abu-<span style="color:#7950d8;">Yahya</span>
                            </p>
                            <p style="margin:0; color:#656e84; font-size:11.5px; line-height:1.8;">
                                This is an automated email, please don't reply to it directly.
                            </p>
                            <p style="margin:10px 0 0; color:#8890a4; font-size:11px;">
                                &copy; ${year} Abu-Yahya. All rights reserved.
                            </p>
                        </td>
                    </tr>

                </table>

            </td>
        </tr>
    </table>

</body>
</html>`;
};
