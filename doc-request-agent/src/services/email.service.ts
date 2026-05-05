/**
 * Email service stub — replace the body of sendInviteEmail with
 * Nodemailer / SendGrid / Resend when ready for production.
 */
export function logInviteEmail(
    email: string,
    templateName: string,
    requiredDocs: string[],
): void {
    console.log(
        `[DocRequestAgent] 📧 INVITE → ${email} | Template: "${templateName}" | Required docs: ${requiredDocs.join(', ')}`,
    );
}
