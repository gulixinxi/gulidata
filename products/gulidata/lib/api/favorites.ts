/**
 * 收藏夹相关 API hooks
 */
import { useQuery } from "@tanstack/react-query";
import { apiUrl } from "./url";

const API_BASE = apiUrl("/api/v1/favorites");

export interface Favorite {
  id: string;
  category: string;
  label: string;
  folder_path: string;
  last_accessed: string;
  file_count: number;
}

export function useFavorites() {
  return useQuery({
    queryKey: ["favorites"],
    queryFn: async () => {
      const res = await fetch(API_BASE);
      const data = await res.json();
      return data.data.favorites as Favorite[];
    },
  });
}
