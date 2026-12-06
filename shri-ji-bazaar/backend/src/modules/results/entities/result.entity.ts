export interface ResultEntity {
  id: string;
  roundId: string;
  gameId: string;
  gameName?: string;
  roundNumber?: string | number;
  result: string;
  status?: string;
  startTime?: string;
  endTime?: string;
  resultTime?: string;
  declaredAt: string;
  createdAt: string;
}
