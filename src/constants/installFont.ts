// Side-effect import: must be the first import in index.ts so the StyleSheet
// patch is in place before any screen module creates its styles.
import { installAppFont } from './fonts';

installAppFont();
