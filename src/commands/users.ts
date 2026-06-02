import { setUser } from "../config";
import { createUser, getUser, getUsers } from "src/lib/db/queries/users";
import { readConfig } from "../config";

export async function handlerLogin(cmdName: string, ...args: string[]) {
  if (args.length !== 1) {
    throw new Error(`usage: ${cmdName} <name>`);
  }
  const userName = args[0];
  const user = await getUser(userName);
  if (!user) {
    throw new Error('User does not exist');
  }
  setUser(userName);
  console.log(`User switched successfully`);
}

export async function handlerRegister(cmdName: string, ...args: string[]) {
  if(args.length !== 1) {
    throw new Error(`usage: ${cmdName} <name>`);
  }
  const userName = args[0];
  let user = await getUser(userName);
  if (user) {
    throw new Error('User already exists');
  }
  user = await createUser(userName);
  setUser(user.name);
  console.log(`User ${user.name} was created`);
}

export async function handlerUsers(cmdName: string, ...args: string[]) {
  const users = await getUsers();
  const current = readConfig().currentUserName;

  for(const user of users) {
    if (user.name === current) {
      console.log(`* ${user.name} (current)`);
    } else {
      console.log(`* ${user.name}`);
    }
  }
}