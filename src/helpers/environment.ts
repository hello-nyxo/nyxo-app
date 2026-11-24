import * as Device from 'expo-device'

/**
 * True in dev builds and on simulators — the environments where the pro
 * unlock and sample-data affordances should exist. `Device.isDevice` is a
 * synchronous constant, so this never flickers and cannot be fooled by
 * missing signing info. Store/TestFlight builds run on real devices and
 * always return false.
 */
export const isTestBuild = __DEV__ || !Device.isDevice

export const useIsTestBuild = (): boolean => isTestBuild
