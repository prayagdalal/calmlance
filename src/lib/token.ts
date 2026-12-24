import { getRandomBytes } from 'expo-crypto';

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
/** 32 characters, 192 random bits. */
export const newToken = () => Array.from(getRandomBytes(32), (b) => ABC[b & 63]).join('');
