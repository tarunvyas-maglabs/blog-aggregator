import { getUser, User } from "src/lib/db/queries/users";
import { CommandHandler } from "./commands";
import { readConfig } from "src/config";

type UserCommandHandler = (
  cmdName: string,
  user: User,
  ...args: string[]
) => Promise<void>;

type middlewareLoggedIn = (handler: UserCommandHandler) => CommandHandler;

export function middlewareLoggedIn(handler: UserCommandHandler): CommandHandler {
  return async (cmdName: string, ...args: string[]): Promise<void> => {
    const userName = readConfig().currentUserName;
    const user = await getUser(userName);

    if(!user) {
      throw new Error(`User ${userName} not found`);
    }
    await handler(cmdName, user, ...args);
  }
}
