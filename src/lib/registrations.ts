export interface ParticipantDraft {
  name: string;
  email: string;
  age: number;
  clubSchool: string;
}

export interface ExistingParticipant {
  player_name: string;
  email: string;
}

export const participantKey = (name: string, email: string) =>
  `${name.trim().toLocaleLowerCase()}|${email.trim().toLocaleLowerCase()}`;

export const findDuplicateParticipantIndexes = (participants: ParticipantDraft[]) => {
  const seen = new Set<string>();
  const duplicates = new Set<number>();

  participants.forEach((participant, index) => {
    const key = participantKey(participant.name, participant.email);
    if (seen.has(key)) duplicates.add(index);
    else seen.add(key);
  });

  return duplicates;
};

export const removeExistingParticipants = <T extends ParticipantDraft>(
  participants: T[],
  existing: ExistingParticipant[],
) => {
  const existingKeys = new Set(existing.map((participant) => participantKey(participant.player_name, participant.email)));
  const seen = new Set<string>();
  const unique: T[] = [];
  let skipped = 0;

  for (const participant of participants) {
    const key = participantKey(participant.name, participant.email);
    if (existingKeys.has(key) || seen.has(key)) {
      skipped += 1;
    } else {
      seen.add(key);
      unique.push(participant);
    }
  }

  return { unique, skipped };
};
