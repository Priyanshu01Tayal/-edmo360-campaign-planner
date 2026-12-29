import { Repositories } from '../repositories/types';
import { hashPassword } from '../services/authService';

export async function seedDemoUsers(repos: Repositories) {
  const marketingPasswordHash = await hashPassword('Marketing@123');
  const advisorPasswordHash = await hashPassword('Advisor@123');

  const marketing = await repos.users.upsert({
    name: 'Elena Vance',
    email: 'marketing@example.edu',
    passwordHash: marketingPasswordHash,
    role: 'MARKETING',
    title: 'Director of Admissions Marketing'
  });

  const advisor = await repos.users.upsert({
    name: 'Marcus Sterling',
    email: 'advisor@example.edu',
    passwordHash: advisorPasswordHash,
    role: 'ADMISSIONS_ADVISOR',
    title: 'Senior Admissions Advisor'
  });

  return { marketing, advisor };
}
