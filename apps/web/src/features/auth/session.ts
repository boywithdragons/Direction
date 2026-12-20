export interface Session { username: string; tab: string; token: string }
export const SPREADSHEET_ID = '1M3pYhe5A0YppsVXLDNj-SJDatSnniTXz5VUlEOjtStk';
export const USER_TABS: Record<string, string> = { boywithdragons: 'Sheet1', missdragon: 'Sheet2', NuLl: 'Sheet3' };
export function scopedKey(username: string, key: string) { return `direction:${username}:${key}`; }
export function isKnownUser(username: string) { return Object.hasOwn(USER_TABS, username); }
