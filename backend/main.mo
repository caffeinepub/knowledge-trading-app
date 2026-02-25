import Time "mo:core/Time";
import List "mo:core/List";
import Map "mo:core/Map";
import Text "mo:core/Text";
import Array "mo:core/Array";
import Iter "mo:core/Iter";
import Principal "mo:core/Principal";
import Runtime "mo:core/Runtime";
import MixinAuthorization "authorization/MixinAuthorization";
import AccessControl "authorization/access-control";

actor {
  let accessControlState = AccessControl.initState();
  include MixinAuthorization(accessControlState);

  public type Category = {
    #programming;
    #design;
    #writing;
    #language;
    #music;
    #other;
  };

  public type ListingType = {
    #offer;
    #request;
  };

  public type UserProfile = {
    id : Principal;
    username : Text;
    bio : Text;
    skillsOffered : [Text];
    skillsWanted : [Text];
    reputation : Nat;
  };

  public type KnowledgeListing = {
    id : Nat;
    owner : Text;
    title : Text;
    description : Text;
    category : Category;
    listingType : ListingType;
    price : Nat;
    createdAt : Time.Time;
  };

  public type Trade = {
    listingId : Nat;
    buyerId : Principal;
    sellerId : Principal;
    amount : Nat;
    timestamp : Time.Time;
  };

  let userProfilesState = Map.empty<Principal, UserProfile>();
  let creditBalances = Map.empty<Principal, Nat>();
  let listings = Map.empty<Nat, KnowledgeListing>();
  var nextListingId = 0;
  let trades = List.empty<Trade>();

  public shared ({ caller }) func registerUser(username : Text, bio : Text, skillsOffered : [Text], skillsWanted : [Text]) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only authenticated users can register");
    };

    if (username.isEmpty()) {
      Runtime.trap("Username cannot be empty");
    };

    if (userProfilesState.get(caller) != null) {
      Runtime.trap("User already registered");
    };

    let profile : UserProfile = {
      id = caller;
      username;
      bio;
      skillsOffered;
      skillsWanted;
      reputation = 0;
    };
    userProfilesState.add(caller, profile);
    creditBalances.add(caller, 100);
  };

  public query ({ caller }) func getCallerUserProfile() : async ?UserProfile {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only authenticated users can view their profile");
    };
    userProfilesState.get(caller);
  };

  public query ({ caller }) func getUserProfile(user : Principal) : async ?UserProfile {
    if (caller != user and not AccessControl.isAdmin(accessControlState, caller)) {
      Runtime.trap("Unauthorized: Can only view your own profile");
    };
    userProfilesState.get(user);
  };

  public shared ({ caller }) func saveCallerUserProfile(updatedProfile : UserProfile) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can update profiles");
    };

    switch (userProfilesState.get(caller)) {
      case (null) {
        Runtime.trap("User not found");
      };
      case (?existingProfile) {
        if (updatedProfile.id != existingProfile.id) {
          Runtime.trap("Profile ID mismatch");
        };
        userProfilesState.add(caller, updatedProfile);
      };
    };
  };

  public shared ({ caller }) func createListing(title : Text, description : Text, category : Category, listingType : ListingType, price : Nat) : async Nat {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only authenticated users can create listings");
    };

    if (title.isEmpty()) {
      Runtime.trap("Title cannot be empty");
    };
    if (description.isEmpty()) {
      Runtime.trap("Description cannot be empty");
    };
    if (price == 0) {
      Runtime.trap("Price cannot be zero");
    };

    let listing : KnowledgeListing = {
      id = nextListingId;
      owner = caller.toText();
      title;
      description;
      category;
      listingType;
      price;
      createdAt = Time.now();
    };
    listings.add(nextListingId, listing);
    nextListingId += 1;
    listing.id;
  };

  public shared ({ caller }) func updateListing(listingId : Nat, title : Text, description : Text, category : Category, listingType : ListingType, price : Nat) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only authenticated users can update listings");
    };

    if (title.isEmpty() or description.isEmpty() or price == 0) {
      Runtime.trap("Invalid listing data");
    };

    switch (listings.get(listingId)) {
      case (null) {
        Runtime.trap("Listing not found");
      };
      case (?existingListing) {
        if (existingListing.owner != caller.toText() and not AccessControl.isAdmin(accessControlState, caller)) {
          Runtime.trap("Only the owner can update this listing");
        };
        let updatedListing : KnowledgeListing = {
          existingListing with
          title;
          description;
          category;
          listingType;
          price;
        };
        listings.add(listingId, updatedListing);
      };
    };
  };

  public shared ({ caller }) func deleteListing(listingId : Nat) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only authenticated users can delete listings");
    };

    switch (listings.get(listingId)) {
      case (null) {
        Runtime.trap("Listing not found");
      };
      case (?existingListing) {
        if (existingListing.owner != caller.toText() and not AccessControl.isAdmin(accessControlState, caller)) {
          Runtime.trap("Only the owner can delete this listing");
        };
        listings.remove(listingId);
      };
    };
  };

  public query ({ caller }) func getListing(listingId : Nat) : async ?KnowledgeListing {
    listings.get(listingId);
  };

  public query ({ caller }) func getAllListings() : async [KnowledgeListing] {
    listings.values().toArray();
  };

  public query ({ caller }) func getListingsByUser(owner : Text) : async [KnowledgeListing] {
    let filtered = listings.values().toArray().filter(
      func(listing) { listing.owner == owner }
    );
    filtered;
  };

  public query ({ caller }) func getListingsByCategory(category : Category) : async [KnowledgeListing] {
    let filtered = listings.values().toArray().filter(
      func(listing) { listing.category == category }
    );
    filtered;
  };

  public query ({ caller }) func getBalance(userId : Principal) : async Nat {
    if (caller != userId and not AccessControl.isAdmin(accessControlState, caller)) {
      Runtime.trap("Unauthorized: Can only view your own balance");
    };
    switch (creditBalances.get(userId)) {
      case (null) {
        Runtime.trap("User not found");
      };
      case (?balance) { balance };
    };
  };

  public shared ({ caller }) func transferCredits(to : Principal, amount : Nat) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only authenticated users can transfer credits");
    };

    if (amount == 0) {
      Runtime.trap("Cannot transfer zero credits");
    };
    if (to == caller) {
      Runtime.trap("Cannot transfer credits to yourself");
    };

    switch (creditBalances.get(caller)) {
      case (null) {
        Runtime.trap("Caller not found");
      };
      case (?fromBalance) {
        if (fromBalance < amount) {
          Runtime.trap("Insufficient credits");
        };
        let fromNewBalance = fromBalance - amount : Nat;
        creditBalances.add(caller, fromNewBalance);

        let toBalance = switch (creditBalances.get(to)) {
          case (null) { 0 };
          case (?balance) { balance };
        };
        let toNewBalance = toBalance + amount;
        creditBalances.add(to, toNewBalance);
      };
    };
  };

  public shared ({ caller }) func recordTrade(listingId : Nat, buyerId : Principal, sellerId : Principal, amount : Nat) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only authenticated users can record trades");
    };

    if (caller != buyerId) {
      Runtime.trap("Unauthorized: Only the buyer can initiate a trade");
    };

    if (amount == 0) {
      Runtime.trap("Cannot record trade with zero amount");
    };
    if (buyerId == sellerId) {
      Runtime.trap("Buyer and seller cannot be the same");
    };
    if (creditBalances.get(buyerId) == null or creditBalances.get(sellerId) == null) {
      Runtime.trap("Buyer or seller not found");
    };

    let buyerBalance = switch (creditBalances.get(buyerId)) {
      case (null) { Runtime.trap("Buyer not found") };
      case (?balance) { balance };
    };
    if (buyerBalance < amount) {
      Runtime.trap("Insufficient credits");
    };

    creditBalances.add(buyerId, buyerBalance - amount : Nat);

    let sellerBalance = switch (creditBalances.get(sellerId)) {
      case (null) { 0 };
      case (?balance) { balance };
    };
    creditBalances.add(sellerId, sellerBalance + amount);

    let trade : Trade = {
      listingId;
      buyerId;
      sellerId;
      amount;
      timestamp = Time.now();
    };
    trades.add(trade);
  };

  public query ({ caller }) func getTradeHistory(userId : Principal) : async [Trade] {
    if (caller != userId and not AccessControl.isAdmin(accessControlState, caller)) {
      Runtime.trap("Unauthorized: Can only view your own trade history");
    };
    trades.toArray().filter(
      func(trade) { trade.buyerId == userId or trade.sellerId == userId }
    );
  };
};
