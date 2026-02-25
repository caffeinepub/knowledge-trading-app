import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export interface UserProfile {
    id: Principal;
    bio: string;
    skillsOffered: Array<string>;
    username: string;
    reputation: bigint;
    skillsWanted: Array<string>;
}
export type Time = bigint;
export interface Trade {
    listingId: bigint;
    buyerId: Principal;
    timestamp: Time;
    sellerId: Principal;
    amount: bigint;
}
export interface KnowledgeListing {
    id: bigint;
    title: string;
    owner: string;
    createdAt: Time;
    description: string;
    listingType: ListingType;
    category: Category;
    price: bigint;
}
export enum Category {
    music = "music",
    other = "other",
    design = "design",
    language = "language",
    writing = "writing",
    programming = "programming"
}
export enum ListingType {
    offer = "offer",
    request = "request"
}
export enum UserRole {
    admin = "admin",
    user = "user",
    guest = "guest"
}
export interface backendInterface {
    assignCallerUserRole(user: Principal, role: UserRole): Promise<void>;
    createListing(title: string, description: string, category: Category, listingType: ListingType, price: bigint): Promise<bigint>;
    deleteListing(listingId: bigint): Promise<void>;
    getAllListings(): Promise<Array<KnowledgeListing>>;
    getBalance(userId: Principal): Promise<bigint>;
    getCallerUserProfile(): Promise<UserProfile | null>;
    getCallerUserRole(): Promise<UserRole>;
    getListing(listingId: bigint): Promise<KnowledgeListing | null>;
    getListingsByCategory(category: Category): Promise<Array<KnowledgeListing>>;
    getListingsByUser(owner: string): Promise<Array<KnowledgeListing>>;
    getTradeHistory(userId: Principal): Promise<Array<Trade>>;
    getUserProfile(user: Principal): Promise<UserProfile | null>;
    isCallerAdmin(): Promise<boolean>;
    recordTrade(listingId: bigint, buyerId: Principal, sellerId: Principal, amount: bigint): Promise<void>;
    registerUser(username: string, bio: string, skillsOffered: Array<string>, skillsWanted: Array<string>): Promise<void>;
    saveCallerUserProfile(updatedProfile: UserProfile): Promise<void>;
    transferCredits(to: Principal, amount: bigint): Promise<void>;
    updateListing(listingId: bigint, title: string, description: string, category: Category, listingType: ListingType, price: bigint): Promise<void>;
}
