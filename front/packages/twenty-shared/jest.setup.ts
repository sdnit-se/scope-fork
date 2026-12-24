// jsdom lacks TextEncoder and TextDecoder, which the router needs.
import { TextDecoder, TextEncoder } from 'node:util';

Object.assign(globalThis, { TextDecoder, TextEncoder });
