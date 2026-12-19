/** Universal API envelope. Every /api/** route (except /api/health) returns this shape. */
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}
