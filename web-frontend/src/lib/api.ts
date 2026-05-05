import { API_BASE_URL } from "@/lib/apiConfig";
import {
  getAuthTokenFromStorage,
  persistSessionSnapshot,
} from "@/services/sessionStorage";
import type { SessionUser } from "@/types/session";

// API service for backend communication

class ApiService {
  private getAuthToken(): string | null {
    return getAuthTokenFromStorage();
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const token = this.getAuthToken();
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: response.statusText }));
      throw new Error(error.message || `HTTP error! status: ${response.status}`);
    }

    return response.json();
  }

  // Auth endpoints
  async register(data: { full_name: string; email: string; password: string; role: string }) {
    return this.request<{ token: string; user: SessionUser }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async login(email: string, password: string) {
    return this.request<{ token: string; user: SessionUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  async walletAuth(walletAddress: string, signature?: string, profile?: { full_name?: string; email?: string; phone_number?: string }) {
    try {
      const body: {
        wallet_address: string;
        signature?: string;
        full_name?: string;
        email?: string;
        phone_number?: string;
      } = { wallet_address: walletAddress };
      if (signature) body.signature = signature;
      if (profile) {
        if (profile.full_name) body.full_name = profile.full_name;
        if (profile.email) body.email = profile.email;
        if (profile.phone_number) body.phone_number = profile.phone_number;
      }

      const response = await fetch(`${API_BASE_URL}/auth/wallet`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: response.statusText }));
        console.error('Wallet auth error response:', error);
        throw new Error(error.message || `HTTP error! status: ${response.status}`);
      }

      const data = (await response.json()) as { token?: string; user?: SessionUser; nonce?: string };

      // If token received, store it and user data (store both for compatibility)
      if (data.token && data.user) {
        persistSessionSnapshot(data.token, data.user);
      }

      return data;
    } catch (err) {
      console.error('Wallet auth request error:', err);
      throw err;
    }
  }

  async walletAuthByEmail(email: string) {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/wallet/by-email`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: response.statusText }));
        console.error('Wallet auth by email error response:', error);
        throw new Error(error.message || `HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data;
    } catch (err) {
      console.error('Wallet auth by email request error:', err);
      throw err;
    }
  }

  async requestEmailOtp(email: string, role?: 'OWNER' | 'ISSUER' | 'VERIFIER') {
    return this.request<{ message: string; expires_in_seconds: number; otp_debug?: string }>(
      '/auth/email/request-otp',
      {
        method: 'POST',
        body: JSON.stringify({ email, role }),
      }
    );
  }

  async verifyEmailOtp(
    email: string,
    otp: string,
    role?: 'OWNER' | 'ISSUER' | 'VERIFIER'
  ) {
    return this.request<{ token: string; user: SessionUser; requires_profile_setup?: boolean }>(
      '/auth/email/verify-otp',
      {
        method: 'POST',
        body: JSON.stringify({ email, otp, role }),
      }
    );
  }

 

  async updateProfile(data: { full_name?: string; email?: string; phone_number?: string }) {
    return this.request<{ user: SessionUser }>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  // IPFS/Asset endpoints
  async checkIpfsHealth() {
    return this.request<{ connected: boolean; apiUrl: string; version?: unknown; error?: string }>('/ipfs/health');
  }

  async uploadEncryptedAsset(
    encryptedFile: Blob,
    metadata: {
      title: string;
      type?: string;
      content_hash: string;
      wallet_address: string;
      assigned_nominee_id?: string;
      asset_id?: string;
      wrapped_key?: string; // wrapped key used for client-side decryption (base64 payload)
    }
  ) {
    console.log('[uploadEncryptedAsset] Called with metadata:', {
      title: metadata.title,
      type: metadata.type,
      wallet_address: metadata.wallet_address,
      asset_id: metadata.asset_id,
      has_wrapped_key: !!metadata.wrapped_key,
      wrapped_key_length: metadata.wrapped_key?.length,
      wrapped_key_sample: metadata.wrapped_key?.substring(0, 50),
    });

    const formData = new FormData();
    
    // Encrypted file to be uploaded to IPFS
    formData.append('file', encryptedFile, metadata.title || 'certificate');
    
    formData.append('title', metadata.title);
    formData.append('wallet_address', metadata.wallet_address);
    if (metadata.asset_id) formData.append('asset_id', metadata.asset_id);
    if (metadata.type) formData.append('type', metadata.type);
    if (metadata.content_hash) formData.append('content_hash', metadata.content_hash);
    if (metadata.assigned_nominee_id) {
      formData.append('assigned_nominee_id', metadata.assigned_nominee_id);
    }
    if (metadata.wrapped_key) {
      console.log('[uploadEncryptedAsset] Appending wrapped_key to FormData');
      formData.append('wrapped_key', metadata.wrapped_key);
    } else {
      console.warn('[uploadEncryptedAsset] WARNING: wrapped_key is missing or falsy!');
    }

    console.log('[uploadEncryptedAsset] FormData ready, sending to', `${API_BASE_URL}/assets`);

    const response = await fetch(`${API_BASE_URL}/assets`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: response.statusText }));
      throw new Error(error.message || `HTTP error! status: ${response.status}`);
    }

    return response.json();
  }

  async createCertificate(certificateData: {
    content: string;
    title: string;
    category: string;
    description: string;
    recipientType: string;
    recipientId: string;
    certificateDetails: Array<{ label: string; value: string }>;
    wrapped_key?: string;
  }) {
    // Dynamic import to avoid issues with ethers in browser
    const { ethers } = await import('ethers');
    // Generate commitment hash from certificate content + current date
    const currentDate = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    // Use keccak256 for consistency with blockchain (same as deploy script)
    const commitmentHash = ethers.keccak256(
      ethers.AbiCoder.defaultAbiCoder().encode(
        ["address", "string", "string", "string", "string", "string", "string", "string"],
        [
          "0x0000000000000000000000000000000000000000", // placeholder address
          certificateData.content,
          certificateData.title,
          certificateData.category,
          certificateData.description,
          certificateData.recipientType,
          certificateData.recipientId,
          currentDate,
        ]
      )
    );
    const registration = await this.registerCertificateCommitment(
      commitmentHash,
      certificateData.wrapped_key,
    );

    return {
      commitmentHash,
      registration,
    };
  }

  async registerCertificateCommitment(commitmentHash: string, wrapped_key?: string) {
    return this.request<{ accepted: boolean; commitmentHash: string }>('/certificates', {
      method: 'POST',
      body: JSON.stringify({ commitmentHash, wrapped_key }),
      headers: { 'Content-Type': 'application/json' },
    });
  }

  async bindCertificateToAsset(assetId: string, certificateId: string) {
    return this.request<{ asset_id: string; certificate_id: string }>(
      `/certificates/${encodeURIComponent(assetId)}/bind-certificate`,
      {
        method: 'POST',
        body: JSON.stringify({ certificateId }),
        headers: { 'Content-Type': 'application/json' },
      },
    );
  }
}

export const apiService = new ApiService();
