import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { certificatesApi } from "@/api/certificates";

export function useCertificates(walletAddress: string | null | undefined) {
  return useQuery({
    queryKey: ["certificates", walletAddress],
    queryFn: () => certificatesApi.fetchMyCertificates(walletAddress || ""),
    enabled: Boolean(walletAddress),
    staleTime: 30_000,
  });
}

export function useGenerateShareLink(walletAddress: string | null | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (assetId: string) => certificatesApi.generateShareLink(assetId),
    onSuccess: () => {
      if (walletAddress) {
        void queryClient.invalidateQueries({
          queryKey: ["certificates", walletAddress],
        });
      }
    },
  });
}
