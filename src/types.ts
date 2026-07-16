/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface GateStatus {
  id: string;
  name: string;
  congestion: number;
  throughput: number;
  status: "NORMAL" | "HEAVY" | "BACKED_UP";
}

export interface ConcessionQueue {
  id: string;
  name: string;
  waitTime: number;
  status: "CLEAR" | "MODERATE" | "BUSY" | "VERY_BUSY";
  popularItem: string;
}

export interface TransitStatus {
  id: string;
  name: string;
  waitTime: number;
  status: "NORMAL" | "HEAVY" | "DELAYED";
  description: string;
}

export interface StaffAlert {
  id: string;
  level: "info" | "warning" | "danger";
  source: "OpsPulse" | "FanVibe" | "Manual";
  message: string;
  timestamp: string;
  resolved: boolean;
  sector?: string;
}

export interface StadiumState {
  capacity: number;
  attendance: number;
  stadiumName: string;
  match: string;
  timeToKickoff: string;
  gates: GateStatus[];
  concessions: ConcessionQueue[];
  transit: TransitStatus[];
  alerts: StaffAlert[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  content: string;
  timestamp: string;
  agentType?: "OpsPulse" | "FanVibe";
  toolExecuted?: boolean;
  toolResultMsg?: string;
}
