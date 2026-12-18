/** An error whose message is safe to show in a panel. */
export class MonidError extends Error {
  constructor(
    message: string,
    public status = 502,
  ) {
    super(message);
  }
}
