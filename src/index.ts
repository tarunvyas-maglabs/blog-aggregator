import { type CommandsRegistry, registerCommand, runCommand } from "./commands/commands.js"
import { handlerLogin, handlerRegister, handlerUsers } from "./commands/users.js";
import { middlewareLoggedIn } from "./commands/middleware.js";
import { handlerAgg, handlerAddFeed, handlerFeeds, handlerFollow, handlerFollowing, handlerDeleteFollow } from "./commands/feed.js";
import { handlerReset } from "./commands/reset.js";
import { handlerBrowse } from "./commands/browse.js";

async function main() {
  const args = process.argv.slice(2)

  if(args.length < 1) {
    console.log("usage: cli <command> [args...]");
    process.exit(1);
  }

  const cmdName = args[0];
  const cmdArgs = args.slice(1);
  const commandsRegistery: CommandsRegistry = {};

  registerCommand(commandsRegistery, "login", handlerLogin);
  registerCommand(commandsRegistery, "register", handlerRegister);
  registerCommand(commandsRegistery, "reset", handlerReset);
  registerCommand(commandsRegistery, "users", handlerUsers);
  registerCommand(commandsRegistery, "agg", handlerAgg);
  registerCommand(commandsRegistery, "addfeed", middlewareLoggedIn(handlerAddFeed));
  registerCommand(commandsRegistery, "feeds", handlerFeeds);
  registerCommand(commandsRegistery, "follow", middlewareLoggedIn(handlerFollow));
  registerCommand(commandsRegistery, "following", middlewareLoggedIn(handlerFollowing));
  registerCommand(commandsRegistery, "unfollow", middlewareLoggedIn(handlerDeleteFollow));
  registerCommand(commandsRegistery, "browse", middlewareLoggedIn(handlerBrowse));
  
  try {
    await runCommand(commandsRegistery, cmdName, ...cmdArgs);
    process.exit(0);
  } catch (error) {
    if(error instanceof Error) {
      console.error(`Error running command ${cmdName}: ${error.message}`);
    } else {
      console.error(`Error running command ${cmdName}: ${error}`);
    }
    process.exit(1);
  }
}

main();