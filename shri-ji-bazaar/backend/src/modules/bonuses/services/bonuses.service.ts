import { BonusesRepository, isAvailable } from '../repositories/bonuses.repository';

export class BonusesService {
  constructor(private bonusesRepo: BonusesRepository) {}

  async getAll(options: any, availableOnly = false) {
    const bonuses = await this.bonusesRepo.findAll(options);
    return availableOnly ? bonuses.filter(bonus => isAvailable(bonus)) : bonuses;
  }

  async getById(id: string, availableOnly = false) {
    const bonus = await this.bonusesRepo.findById(id);
    if (!bonus || (availableOnly && !isAvailable(bonus))) throw new Error('Bonus not found');
    return bonus;
  }

  async claim(userId: string, bonusId: string) {
    return this.bonusesRepo.claimBonus(userId, bonusId);
  }

  async getUserClaimed(userId: string) {
    return this.bonusesRepo.getUserClaimed(userId);
  }

  async create(data: any) {
    this.validate(data);
    return this.bonusesRepo.create(data);
  }

  async update(id: string, data: any) {
    const existing = await this.getById(id);
    this.validate({ ...existing, ...data }, data);
    return this.bonusesRepo.update(id, data);
  }
  private validate(bonus: any, changes = bonus) {
    if (!bonus.name?.trim() || !bonus.type?.trim()) throw new Error('Enter a bonus name and type.');
    if ('points' in changes && (!Number.isInteger(bonus.points) || bonus.points < 1 || bonus.points > 2147483647)) {
      throw new Error('Reward points must be a positive whole number.');
    }
    for (const date of [bonus.startDate, bonus.endDate]) {
      if (date != null && (typeof date !== 'string' || !Number.isFinite(Date.parse(date)))) {
        throw new Error('Enter a valid schedule date.');
      }
    }
    if (bonus.startDate && bonus.endDate && Date.parse(bonus.endDate) <= Date.parse(bonus.startDate)) {
      throw new Error('Expiry must be after the start time.');
    }
  }

}
