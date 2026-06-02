import { XMLParser } from "fast-xml-parser";
import { readConfig } from "src/config";
import { getUser } from "src/lib/db/queries/users";
import { createFeed, getFeedsWithUsers, createFeedFollow, getFeedFromUrl, getFeedFollowsForUser, deleteFeedFollow, getNextFeedToFetch, markFeedFetched } from "src/lib/db/queries/feed";
import { createPost } from '../lib/db/queries/posts';
import type { Feed } from "src/lib/db/queries/feed";
import type { User } from "src/lib/db/queries/users";
import { parseDuration } from "src/lib/time";
import { NewPost } from "src/lib/db/schema";

type RSSFeed = {
  channel: {
    title: string;
    link: string;
    description: string;
    item: RSSItem[];
  };
};

type RSSItem = {
  title: string;
  link: string;
  description: string;
  pubDate: string;
}

async function fetchFeed(feedUrl: string) {
  const response = await fetch(feedUrl, {
    headers: {
      'User-Agent': 'gator'
    }
  })

  if(!response.ok) {
    throw new Error('Error');
  }

  const data = await response.text()

  const parser = new XMLParser({
    processEntities: false
  });
  const obj = parser.parse(data);

  if(!('channel' in obj.rss)) {
    throw new Error('invalid');
  }
  const channel = obj.rss.channel;

  if(!('title' in channel) || !('link' in channel) || !('description' in channel)) {
    throw new Error('Fields are missing from channel');
  }
  const title = channel.title;
  const link = channel.link;
  const description = channel.description;

  let items = [];
  if(Array.isArray(channel.item)){
    items = channel.item;
  } else if (typeof channel.item === 'object'){
    items = [channel.item];
  }
  const validItems: RSSItem[] = [];
  for (const item of items) {
    const title = item.title;
    const link = item.link;
    const description = item.description;
    const pubDate = item.pubDate;

    if(typeof title === 'string' && typeof link === 'string' && typeof description === 'string' && typeof pubDate === 'string') {
      validItems.push({
        title,
        link,
        description,
        pubDate
      });
    }
  }

  const feed: RSSFeed = {
    channel: {
      title,
      description,
      link,
      item: validItems
    }
  }
  return feed;
}

export async function handlerAgg(cmdName: string, ...args: string[]): Promise<void> {
  if(args.length !== 1) {
    throw new Error(`usage: ${cmdName} <time_between_reqs>`);
  }
  const timeArg = args[0];
  const timeBetweenRequests = parseDuration(timeArg);
  if (!timeBetweenRequests) {
    throw new Error(`invalid duration: ${timeArg} - use format 1h 30m 15s or 3500ms`)
  }
  console.log(`Collecting feeds every ${timeArg}...`);

  scrapeFeeds().catch(handleError);

  const interval = setInterval(() => {
    scrapeFeeds().catch(handleError);
  }, timeBetweenRequests);

  await new Promise<void>((resolve) => {
    process.on("SIGINT", () => {
      console.log("Shutting down feed aggregator...");
      clearInterval(interval);
      resolve();
    });
  });
}

export async function handlerAddFeed(cmdName: string, user: User, ...args: string[]): Promise<void> {
  if (args.length !== 2) {
    throw new Error(`usage: ${cmdName} <name> <url>`);
  }
  const feedName = args[0];
  const url = args[1];

  const feed = await createFeed(feedName, url, user.id);

  await createFeedFollow(user.id, feed.id);

  printFeed(user, feed);
}

function printFeed(user: User, feed: Feed) {
  console.log(user);
  console.log(feed);
}

export async function handlerFeeds(cmdName: string, ...args: string[]): Promise<void> {
  const results = await getFeedsWithUsers();
  for (const feed of results) {
    console.log(`* Name: ${feed.feedName}`);
    console.log(`* URL:  ${feed.feedUrl}`);
    console.log(`* User: ${feed.userName}`);
  }
}

export async function handlerFollow(cmdName: string, user: User, ...args: string[]): Promise<void> {
  if (args.length !== 1 ){
    throw new Error(`usage: ${cmdName} <url>`);
  }
  const url = args[0];
  
  const feed = await getFeedFromUrl(url);

  if (!feed) {
    throw Error(`Feed with url ${url} not found`);
  }

  const followInfo = await createFeedFollow(user.id, feed.id);
  console.log(`${followInfo.userName} followed ${followInfo.feedName}`);
};

export async function handlerFollowing(cmdName: string, user: User, ...args: string[]): Promise<void> {

  const feedsFollowing = await getFeedFollowsForUser(user.id);
  for (const feed of feedsFollowing) {
    console.log(feed.feedName);
  }
}

export async function handlerDeleteFollow(cmdName: string, user: User, ...args: string[]): Promise<void> {
  if (args.length !== 1) {
    throw new Error(`usage: ${cmdName} <url>`);
  }

  const url = args[0];

  const feed = await getFeedFromUrl(url);

  if (!feed) {
    throw new Error(`Feed ${feed} not found`);
  }
  
  await deleteFeedFollow(user.id, feed.id);
}

export async function scrapeFeeds() {
  const feedToFetch = await getNextFeedToFetch();
  if (!feedToFetch) {
    throw new Error("No feeds found to fetch");
  }
  const feed = await fetchFeed(feedToFetch.url)
  if(!feed) {
    throw new Error("No feed found");
  }
  await markFeedFetched(feedToFetch.id);
  for (const item of feed.channel.item) {
    console.log(`Found post: %s`, item.title);

    const now = new Date();

    await createPost({
      url: item.link,
      feedId: feedToFetch.id,
      title: item.title,
      createdAt: now,
      updatedAt: now,
      description: item.description,
      publishedAt: new Date(item.pubDate)
    } satisfies NewPost)
  }

  console.log(
    `Feed ${feedToFetch.name} collected, ${feed.channel.item.length} posts found`,
  );
}

function handleError(err: unknown) {
  console.error(`Error scraping feeds: ${err instanceof Error ? err.message : err}`);
}