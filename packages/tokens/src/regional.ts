/** Full regional runtime with every dictionary registered synchronously (native app, tests). */
import { registerRegionalDict } from './regional-core';
import { mr } from './regional/mr';
import { gu } from './regional/gu';
import { ta } from './regional/ta';
import { te } from './regional/te';
import { bn } from './regional/bn';
export * from './regional-core';
registerRegionalDict('mr', mr); registerRegionalDict('gu', gu); registerRegionalDict('ta', ta); registerRegionalDict('te', te); registerRegionalDict('bn', bn);
