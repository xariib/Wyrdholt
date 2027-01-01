// The paired APK can inherit a linked save from an existing installation.
// Recording local inputs must continue even when transport is disabled.
export const localAndroid = import.meta.env.VITE_WYRDHOLT_LOCAL_ANDROID === "true";
export const onlinePlayEnabled = !localAndroid && import.meta.env.VITE_WYRDHOLT_ONLINE_PLAY !== "false";
