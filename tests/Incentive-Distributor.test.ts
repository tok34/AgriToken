import { describe, it, expect, beforeEach } from "vitest";
const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_CLAIM = 101;
const ERR_VESTING_NOT_MET = 102;
const ERR_INVALID_AMOUNT = 103;
const ERR_INVALID_RATE = 104;
const ERR_INVALID_PERIOD = 105;
const ERR_CLAIM_ALREADY_EXISTS = 106;
const ERR_CLAIM_NOT_FOUND = 107;
const ERR_INVALID_FARMER = 108;
const ERR_INVALID_VERIFICATION = 109;
const ERR_TRANSFER_FAILED = 110;
const ERR_INVALID_DAO = 111;
const ERR_INVALID_CONTRACT = 112;
const ERR_PAUSED = 113;
const ERR_INVALID_BLOCK = 114;
const ERR_MAX_CLAIMS_EXCEEDED = 115;
const ERR_INVALID_STATUS = 116;
const ERR_INVALID_UPDATE = 117;
const ERR_AUTHORITY_NOT_SET = 118;
const ERR_INVALID_MIN_REWARD = 119;
const ERR_INVALID_MAX_REWARD = 120;
interface Reward {
  amount: number;
  vestingBlock: number;
  status: boolean;
}
interface ClaimHistory {
  timestamp: number;
  verifiedAmount: number;
}
interface Result<T> {
  ok: boolean;
  value: T;
}
class IncentiveDistributorMock {
  state: {
    contractOwner: string;
    rewardRate: number;
    vestingPeriod: number;
    minRewardAmount: number;
    maxRewardAmount: number;
    paused: boolean;
    nextClaimId: number;
    maxClaimsPerFarmer: number;
    governanceDaoContract: string | null;
    farmerRegistryContract: string | null;
    verificationEngineContract: string | null;
    agriTokenContract: string | null;
    rewards: Map<string, Reward>;
    pendingClaims: Map<string, number>;
    totalRewardsDistributed: Map<string, number>;
    claimHistory: Map<string, ClaimHistory>;
  } = {
    contractOwner: "ST1OWNER",
    rewardRate: 100,
    vestingPeriod: 1440,
    minRewardAmount: 10,
    maxRewardAmount: 1000000,
    paused: false,
    nextClaimId: 0,
    maxClaimsPerFarmer: 10,
    governanceDaoContract: null,
    farmerRegistryContract: null,
    verificationEngineContract: null,
    agriTokenContract: null,
    rewards: new Map(),
    pendingClaims: new Map(),
    totalRewardsDistributed: new Map(),
    claimHistory: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  registeredFarmers: Set<string> = new Set();
  verifiedProduces: Map<string, number> = new Map();
  tokenTransfers: Array<{ amount: number; from: string; to: string }> = [];
  constructor() {
    this.reset();
  }
  reset() {
    this.state = {
      contractOwner: "ST1OWNER",
      rewardRate: 100,
      vestingPeriod: 1440,
      minRewardAmount: 10,
      maxRewardAmount: 1000000,
      paused: false,
      nextClaimId: 0,
      maxClaimsPerFarmer: 10,
      governanceDaoContract: null,
      farmerRegistryContract: null,
      verificationEngineContract: null,
      agriTokenContract: null,
      rewards: new Map(),
      pendingClaims: new Map(),
      totalRewardsDistributed: new Map(),
      claimHistory: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.registeredFarmers = new Set();
    this.verifiedProduces = new Map();
    this.tokenTransfers = [];
  }
  setGovernanceDao(dao: string): Result<boolean> {
    if (this.caller !== this.state.contractOwner) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (dao === "SP000000000000000000002Q6VF78") return { ok: false, value: ERR_INVALID_CONTRACT };
    this.state.governanceDaoContract = dao;
    return { ok: true, value: true };
  }
  setFarmerRegistry(registry: string): Result<boolean> {
    if (this.caller !== this.state.contractOwner) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (registry === "SP000000000000000000002Q6VF78") return { ok: false, value: ERR_INVALID_CONTRACT };
    this.state.farmerRegistryContract = registry;
    return { ok: true, value: true };
  }
  setVerificationEngine(engine: string): Result<boolean> {
    if (this.caller !== this.state.contractOwner) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (engine === "SP000000000000000000002Q6VF78") return { ok: false, value: ERR_INVALID_CONTRACT };
    this.state.verificationEngineContract = engine;
    return { ok: true, value: true };
  }
  setAgriToken(token: string): Result<boolean> {
    if (this.caller !== this.state.contractOwner) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (token === "SP000000000000000000002Q6VF78") return { ok: false, value: ERR_INVALID_CONTRACT };
    this.state.agriTokenContract = token;
    return { ok: true, value: true };
  }
  setRewardRate(newRate: number): Result<boolean> {
    if (this.state.governanceDaoContract !== this.caller) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (newRate <= 0 || newRate > 1000) return { ok: false, value: ERR_INVALID_RATE };
    this.state.rewardRate = newRate;
    return { ok: true, value: true };
  }
  setVestingPeriod(newPeriod: number): Result<boolean> {
    if (this.state.governanceDaoContract !== this.caller) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (newPeriod <= 0) return { ok: false, value: ERR_INVALID_PERIOD };
    this.state.vestingPeriod = newPeriod;
    return { ok: true, value: true };
  }
  togglePause(): Result<boolean> {
    if (this.caller !== this.state.contractOwner) return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.state.paused = !this.state.paused;
    return { ok: true, value: this.state.paused };
  }
  distributeRewards(farmer: string, verifiedProduce: number): Result<number> {
    if (this.state.paused) return { ok: false, value: ERR_PAUSED };
    if (!this.registeredFarmers.has(farmer)) return { ok: false, value: ERR_INVALID_FARMER };
    if (!this.verifiedProduces.has(farmer) || this.verifiedProduces.get(farmer) !== verifiedProduce) return { ok: false, value: ERR_INVALID_VERIFICATION };
    const rewardAmount = verifiedProduce * this.state.rewardRate;
    if (rewardAmount < this.state.minRewardAmount || rewardAmount > this.state.maxRewardAmount) return { ok: false, value: ERR_INVALID_AMOUNT };
    const pending = this.state.pendingClaims.get(farmer) || 0;
    if (pending >= this.state.maxClaimsPerFarmer) return { ok: false, value: ERR_MAX_CLAIMS_EXCEEDED };
    const claimId = this.state.nextClaimId;
    const key = `${farmer}-${claimId}`;
    if (this.state.rewards.has(key)) return { ok: false, value: ERR_CLAIM_ALREADY_EXISTS };
    const vestingBlock = this.blockHeight + this.state.vestingPeriod;
    this.state.rewards.set(key, { amount: rewardAmount, vestingBlock, status: false });
    this.state.claimHistory.set(key, { timestamp: this.blockHeight, verifiedAmount: verifiedProduce });
    this.state.pendingClaims.set(farmer, pending + 1);
    this.state.nextClaimId++;
    return { ok: true, value: claimId };
  }
  claimRewards(claimId: number): Result<boolean> {
    const farmer = this.caller;
    if (this.state.paused) return { ok: false, value: ERR_PAUSED };
    const key = `${farmer}-${claimId}`;
    const claim = this.state.rewards.get(key);
    if (!claim) return { ok: false, value: ERR_CLAIM_NOT_FOUND };
    if (claim.status) return { ok: false, value: ERR_INVALID_STATUS };
    if (this.blockHeight < claim.vestingBlock) return { ok: false, value: ERR_INVALID_BLOCK };
    if (!this.state.agriTokenContract) return { ok: false, value: ERR_AUTHORITY_NOT_SET };
    this.tokenTransfers.push({ amount: claim.amount, from: "contract", to: farmer });
    this.state.rewards.set(key, { ...claim, status: true });
    const pending = this.state.pendingClaims.get(farmer) || 0;
    this.state.pendingClaims.set(farmer, pending - 1);
    const total = this.state.totalRewardsDistributed.get(farmer) || 0;
    this.state.totalRewardsDistributed.set(farmer, total + claim.amount);
    return { ok: true, value: true };
  }
  getNextClaimId(): Result<number> {
    return { ok: true, value: this.state.nextClaimId };
  }
  getReward(farmer: string, claimId: number): Reward | null {
    return this.state.rewards.get(`${farmer}-${claimId}`) || null;
  }
  getPendingClaims(farmer: string): number {
    return this.state.pendingClaims.get(farmer) || 0;
  }
  getTotalRewards(farmer: string): number {
    return this.state.totalRewardsDistributed.get(farmer) || 0;
  }
  getClaimHistory(farmer: string, claimId: number): ClaimHistory | null {
    return this.state.claimHistory.get(`${farmer}-${claimId}`) || null;
  }
}
describe("IncentiveDistributor", () => {
  let contract: IncentiveDistributorMock;
  beforeEach(() => {
    contract = new IncentiveDistributorMock();
    contract.reset();
  });
  it("sets governance dao successfully", () => {
    contract.caller = "ST1OWNER";
    const result = contract.setGovernanceDao("ST2DAO");
    expect(result.ok).toBe(true);
    expect(contract.state.governanceDaoContract).toBe("ST2DAO");
  });
  it("rejects set governance dao by non-owner", () => {
    const result = contract.setGovernanceDao("ST2DAO");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });
  it("sets reward rate successfully", () => {
    contract.caller = "ST1OWNER";
    contract.setGovernanceDao("ST2DAO");
    contract.caller = "ST2DAO";
    const result = contract.setRewardRate(200);
    expect(result.ok).toBe(true);
    expect(contract.state.rewardRate).toBe(200);
  });
  it("rejects invalid reward rate", () => {
    contract.caller = "ST1OWNER";
    contract.setGovernanceDao("ST2DAO");
    contract.caller = "ST2DAO";
    const result = contract.setRewardRate(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_RATE);
  });
  it("distributes rewards successfully", () => {
    contract.caller = "ST1OWNER";
    contract.setFarmerRegistry("ST3REG");
    contract.setVerificationEngine("ST4ENG");
    contract.registeredFarmers.add("ST5FARMER");
    contract.verifiedProduces.set("ST5FARMER", 10);
    const result = contract.distributeRewards("ST5FARMER", 10);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
    const reward = contract.getReward("ST5FARMER", 0);
    expect(reward?.amount).toBe(1000);
    expect(reward?.vestingBlock).toBe(1440);
    expect(contract.getPendingClaims("ST5FARMER")).toBe(1);
  });
  it("rejects distribute rewards when paused", () => {
    contract.caller = "ST1OWNER";
    contract.togglePause();
    const result = contract.distributeRewards("ST5FARMER", 10);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_PAUSED);
  });
  it("claims rewards successfully", () => {
    contract.caller = "ST1OWNER";
    contract.setFarmerRegistry("ST3REG");
    contract.setVerificationEngine("ST4ENG");
    contract.setAgriToken("ST6TOKEN");
    contract.registeredFarmers.add("ST5FARMER");
    contract.verifiedProduces.set("ST5FARMER", 10);
    contract.distributeRewards("ST5FARMER", 10);
    contract.caller = "ST5FARMER";
    contract.blockHeight = 1440;
    const result = contract.claimRewards(0);
    expect(result.ok).toBe(true);
    const reward = contract.getReward("ST5FARMER", 0);
    expect(reward?.status).toBe(true);
    expect(contract.getTotalRewards("ST5FARMER")).toBe(1000);
    expect(contract.tokenTransfers).toEqual([{ amount: 1000, from: "contract", to: "ST5FARMER" }]);
  });
  it("rejects claim before vesting", () => {
    contract.caller = "ST1OWNER";
    contract.setFarmerRegistry("ST3REG");
    contract.setVerificationEngine("ST4ENG");
    contract.setAgriToken("ST6TOKEN");
    contract.registeredFarmers.add("ST5FARMER");
    contract.verifiedProduces.set("ST5FARMER", 10);
    contract.distributeRewards("ST5FARMER", 10);
    contract.caller = "ST5FARMER";
    contract.blockHeight = 1439;
    const result = contract.claimRewards(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_BLOCK);
  });
  it("gets next claim id correctly", () => {
    const result = contract.getNextClaimId();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
  });
  it("rejects distribute with invalid farmer", () => {
    contract.caller = "ST1OWNER";
    contract.setFarmerRegistry("ST3REG");
    contract.setVerificationEngine("ST4ENG");
    const result = contract.distributeRewards("ST5FARMER", 10);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_FARMER);
  });
  it("rejects distribute with invalid verification", () => {
    contract.caller = "ST1OWNER";
    contract.setFarmerRegistry("ST3REG");
    contract.setVerificationEngine("ST4ENG");
    contract.registeredFarmers.add("ST5FARMER");
    const result = contract.distributeRewards("ST5FARMER", 10);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_VERIFICATION);
  });
  it("rejects claim without token contract", () => {
    contract.caller = "ST1OWNER";
    contract.setFarmerRegistry("ST3REG");
    contract.setVerificationEngine("ST4ENG");
    contract.registeredFarmers.add("ST5FARMER");
    contract.verifiedProduces.set("ST5FARMER", 10);
    contract.distributeRewards("ST5FARMER", 10);
    contract.caller = "ST5FARMER";
    contract.blockHeight = 1440;
    const result = contract.claimRewards(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_AUTHORITY_NOT_SET);
  });
});