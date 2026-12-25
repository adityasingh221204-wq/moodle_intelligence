/* Made By Aditya Singh */
export declare const MAX_DURATION: number
export declare const ROUTES: Array<{
  src?: string
  dest?: string
  handle?: string
  continue?: boolean
  headers?: Record<string, string>
}>
export declare const FUNCTION_CONFIG: {
  runtime: string
  handler: string
  launcherType: 'Nodejs'
  shouldAddHelpers: boolean
  supportsResponseStreaming: boolean
  maxDuration: number
}
