import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useActor } from './useActor';
import { useInternetIdentity } from './useInternetIdentity';
import type { UserProfile, KnowledgeListing, Trade, Category, ListingType } from '../backend';
import { Principal } from '@dfinity/principal';

// ─── User Profile ────────────────────────────────────────────────────────────

export function useGetCallerUserProfile() {
  const { actor, isFetching: actorFetching } = useActor();
  const { identity } = useInternetIdentity();

  const query = useQuery<UserProfile | null>({
    queryKey: ['currentUserProfile', identity?.getPrincipal().toString()],
    queryFn: async () => {
      if (!actor) throw new Error('Actor not available');
      return actor.getCallerUserProfile();
    },
    enabled: !!actor && !actorFetching && !!identity,
    retry: false,
  });

  return {
    ...query,
    isLoading: actorFetching || query.isLoading,
    isFetched: !!actor && query.isFetched,
  };
}

export function useGetUserProfile(userId: Principal | null) {
  const { actor, isFetching: actorFetching } = useActor();

  return useQuery<UserProfile | null>({
    queryKey: ['userProfile', userId?.toString()],
    queryFn: async () => {
      if (!actor || !userId) return null;
      return actor.getUserProfile(userId);
    },
    enabled: !!actor && !actorFetching && !!userId,
  });
}

export function useRegisterUser() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      username,
      bio,
      skillsOffered,
      skillsWanted,
    }: {
      username: string;
      bio: string;
      skillsOffered: string[];
      skillsWanted: string[];
    }) => {
      if (!actor) throw new Error('Actor not available');
      return actor.registerUser(username, bio, skillsOffered, skillsWanted);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currentUserProfile'] });
    },
  });
}

export function useSaveCallerUserProfile() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (updatedProfile: UserProfile) => {
      if (!actor) throw new Error('Actor not available');
      return actor.saveCallerUserProfile(updatedProfile);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currentUserProfile'] });
      queryClient.invalidateQueries({ queryKey: ['userProfile'] });
    },
  });
}

// ─── Listings ─────────────────────────────────────────────────────────────────

export function useGetAllListings() {
  const { actor, isFetching: actorFetching } = useActor();

  return useQuery<KnowledgeListing[]>({
    queryKey: ['listings'],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getAllListings();
    },
    enabled: !!actor && !actorFetching,
  });
}

export function useGetListing(listingId: bigint | null) {
  const { actor, isFetching: actorFetching } = useActor();

  return useQuery<KnowledgeListing | null>({
    queryKey: ['listing', listingId?.toString()],
    queryFn: async () => {
      if (!actor || listingId === null) return null;
      return actor.getListing(listingId);
    },
    enabled: !!actor && !actorFetching && listingId !== null,
  });
}

export function useGetListingsByUser(owner: string | null) {
  const { actor, isFetching: actorFetching } = useActor();

  return useQuery<KnowledgeListing[]>({
    queryKey: ['listingsByUser', owner],
    queryFn: async () => {
      if (!actor || !owner) return [];
      return actor.getListingsByUser(owner);
    },
    enabled: !!actor && !actorFetching && !!owner,
  });
}

export function useCreateListing() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      title,
      description,
      category,
      listingType,
      price,
    }: {
      title: string;
      description: string;
      category: Category;
      listingType: ListingType;
      price: bigint;
    }) => {
      if (!actor) throw new Error('Actor not available');
      return actor.createListing(title, description, category, listingType, price);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['listings'] });
      queryClient.invalidateQueries({ queryKey: ['listingsByUser'] });
    },
  });
}

export function useUpdateListing() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      listingId,
      title,
      description,
      category,
      listingType,
      price,
    }: {
      listingId: bigint;
      title: string;
      description: string;
      category: Category;
      listingType: ListingType;
      price: bigint;
    }) => {
      if (!actor) throw new Error('Actor not available');
      return actor.updateListing(listingId, title, description, category, listingType, price);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['listings'] });
      queryClient.invalidateQueries({ queryKey: ['listing', variables.listingId.toString()] });
      queryClient.invalidateQueries({ queryKey: ['listingsByUser'] });
    },
  });
}

export function useDeleteListing() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (listingId: bigint) => {
      if (!actor) throw new Error('Actor not available');
      return actor.deleteListing(listingId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['listings'] });
      queryClient.invalidateQueries({ queryKey: ['listingsByUser'] });
    },
  });
}

// ─── Balance ──────────────────────────────────────────────────────────────────

export function useGetBalance(userId: Principal | null) {
  const { actor, isFetching: actorFetching } = useActor();
  const { identity } = useInternetIdentity();

  return useQuery<bigint>({
    queryKey: ['balance', userId?.toString()],
    queryFn: async () => {
      if (!actor || !userId) throw new Error('Not available');
      return actor.getBalance(userId);
    },
    enabled: !!actor && !actorFetching && !!userId && !!identity,
  });
}

// ─── Trades ───────────────────────────────────────────────────────────────────

export function useRecordTrade() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      listingId,
      buyerId,
      sellerId,
      amount,
    }: {
      listingId: bigint;
      buyerId: Principal;
      sellerId: Principal;
      amount: bigint;
    }) => {
      if (!actor) throw new Error('Actor not available');
      return actor.recordTrade(listingId, buyerId, sellerId, amount);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['balance', variables.buyerId.toString()] });
      queryClient.invalidateQueries({ queryKey: ['balance', variables.sellerId.toString()] });
      queryClient.invalidateQueries({ queryKey: ['tradeHistory'] });
    },
  });
}

export function useGetTradeHistory(userId: Principal | null) {
  const { actor, isFetching: actorFetching } = useActor();
  const { identity } = useInternetIdentity();

  return useQuery<Trade[]>({
    queryKey: ['tradeHistory', userId?.toString()],
    queryFn: async () => {
      if (!actor || !userId) return [];
      return actor.getTradeHistory(userId);
    },
    enabled: !!actor && !actorFetching && !!userId && !!identity,
  });
}
