import { db } from '../index';
import { feeds, users, feedFollows } from '../schema';
import { eq, and, sql } from 'drizzle-orm';

export type Feed = typeof feeds.$inferSelect;

export async function createFeed(name:string, url: string, userId: string): Promise<Feed> {
  const [result] = await db.insert(feeds).values({ name, url, userId }).returning();
  return result;
}

export async function getFeedsWithUsers() {
  return await db
    .select({
      feedName: feeds.name,
      feedUrl: feeds.url,
      userName: users.name,
    })
    .from(feeds)
    .innerJoin(users, eq(feeds.userId, users.id));
}

export async function getFeedFromUrl(url: string) {
  const [result] = await db.select().from(feeds).where(eq(feeds.url, url));
  return result
}

export async function createFeedFollow(userId: string, feedId: string) {
  const [newFeedFollow] = await db.insert(feedFollows).values({ userId, feedId }).returning();
  const [result] = await db.select({ 
    id: feedFollows.id, 
    createdAt: feedFollows.createdAt, 
    updatedAt: feedFollows.updatedAt, 
    feedName: feeds.name, 
    userName: users.name,
    userId: feedFollows.userId,
    feedId: feedFollows.feedId  
  }).from(feedFollows)
    .innerJoin(feeds, eq(feeds.id, feedFollows.feedId))
    .innerJoin(users, eq(users.id, feedFollows.userId))
    .where(eq(feedFollows.id, newFeedFollow.id));
  return result;
}

export async function getFeedFollowsForUser(userId: string) {
  return db.select({ feedName: feeds.name, userName: users.name }).from(feedFollows)
    .innerJoin(feeds, eq(feeds.id, feedFollows.feedId))
    .innerJoin(users, eq(users.id, feedFollows.userId))
    .where(eq(feedFollows.userId, userId));
}

export async function deleteFeedFollow(userId: string, feedId: string) {
  await db.delete(feedFollows).where(and(eq(feedFollows.userId, userId), eq(feedFollows.feedId, feedId)));
}

export async function markFeedFetched(feedId: string) {
  await db.update(feeds).set({ lastFetchedAt: new Date() }).where(eq(feeds.id, feedId));
}

export async function getNextFeedToFetch() {
  const [result] = await db.select()
    .from(feeds)
    .orderBy(sql`${feeds.lastFetchedAt} asc nulls first`)
    .limit(1);
  return result;
}