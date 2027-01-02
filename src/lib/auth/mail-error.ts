/** Plain wording for the errors people meet when Via-MX has to send them an email. */
export function mailErrorMessage(error: { code?: string; message: string }): string {
  if (error.code === "over_email_send_rate_limit") {
    return "We can't send any more emails right now. Use Google or Apple instead, or try again in an hour.";
  }
  if (error.code === "over_request_rate_limit") return "Too many tries. Wait a few minutes, then try again.";
  return error.message;
}
