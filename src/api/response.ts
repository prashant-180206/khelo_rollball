export type ApiResponse<T> = {
  data: T;
  status: number;
  headers: Headers;
};

export function responseData<T>(response: { data: unknown } | undefined): T | undefined {
  return response?.data as T | undefined;
}
