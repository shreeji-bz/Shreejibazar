export interface ResultEntity {
  id: string;
  roundId: string;
  gameId: string;
  gameName?: string;
  roundNumber?: string | number;
  result: string;
  resultTime?: string;
  declaredAt: string;
  createdAt: string;
}
