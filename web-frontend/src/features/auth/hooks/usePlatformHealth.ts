import { useQuery } from "@tanstack/react-query";
import { certificatesApi } from "@/api/certificates";

export function usePlatformHealth() {
  return useQuery({
    queryKey: ["platform", "ipfs-health"],
    queryFn: () => certificatesApi.checkIpfsHealth(),
    staleTime: 60_000,
  });
}
