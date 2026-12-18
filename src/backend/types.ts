// Contrato con el servidor. Todo lo "sellado" viaja cifrado; el backend solo guarda blobs.
import type { Sealed, WrappedKey } from '@/lib/crypto';

export interface User {
  id: string;
  email: string;
}

export interface CoupleRow {
  id: string;
  started_on: string; // YYYY-MM-DD
  invite_pending: boolean; // aún falta que se una la pareja
  wrapped_key: WrappedKey;
  key_check: Sealed;
  meta: Sealed | null;
}

export interface MemberRow {
  user_id: string;
  joined_at: string;
  profile: Sealed | null;
}

export interface AnswerRow {
  user_id: string;
  day: string;
  question_id: string;
  body: Sealed;
  created_at: string;
}

export type GameKind = 'conoces';
export type DeckKind = 'peliculas' | 'comida';

export interface PlayRow {
  user_id: string;
  round: number;
  body: Sealed;
  created_at: string;
}
export interface RoundRow {
  round: number;
  mine: boolean;
  partner: boolean;
}
export interface SwipeRow {
  user_id: string;
  tag: string;
  liked: boolean;
  created_at: string;
}

export interface MemoryRow {
  id: string;
  author: string | null;
  body: Sealed;
  photo: string | null;
  created_at: string;
  updated_at: string;
}

export interface PushSub {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface Membership {
  couple: CoupleRow;
  members: MemberRow[];
}

export interface CreateCoupleInput {
  id: string;
  inviteHash: string;
  wrapped: WrappedKey;
  check: Sealed;
  meta: Sealed;
  profile: Sealed;
}

export type Unsubscribe = () => void;

export interface Backend {
  readonly kind: 'supabase' | 'demo';
  getUser(): Promise<User | null>;
  onAuthChange(cb: (u: User | null) => void): Unsubscribe;
  signUp(email: string, password: string): Promise<{ needsConfirmation: boolean }>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;

  getMembership(): Promise<Membership | null>;
  createCouple(input: CreateCoupleInput): Promise<void>;
  joinCouple(coupleId: string, token: string, profile: Sealed): Promise<void>;
  renewInvite(inviteHash: string): Promise<void>;
  updateMeta(meta: Sealed): Promise<void>;
  updateProfile(profile: Sealed): Promise<void>;
  leaveCouple(): Promise<void>;

  /** Respuestas visibles para mí (las mías + las de mi pareja en días que yo respondí). */
  listAnswers(): Promise<AnswerRow[]>;
  partnerAnswered(day: string): Promise<boolean>;
  bothAnsweredDays(): Promise<string[]>;
  submitAnswer(coupleId: string, day: string, questionId: string, body: Sealed): Promise<void>;

  /** Juegos por rondas: jugadas visibles (las mías + las de mi pareja en rondas que jugué). */
  listPlays(kind: GameKind): Promise<PlayRow[]>;
  gameRounds(kind: GameKind): Promise<RoundRow[]>;
  submitPlay(coupleId: string, kind: GameKind, round: number, body: Sealed): Promise<void>;

  /** Match: mis deslizadas + los "me gusta" de mi pareja que coinciden con los míos. */
  listSwipes(deck: DeckKind): Promise<SwipeRow[]>;
  swipe(coupleId: string, deck: DeckKind, tag: string, liked: boolean): Promise<void>;
  resetSwipes(deck: DeckKind): Promise<void>;

  /** Recuerdos y fechas (cifrados) y sus fotos (bytes ya cifrados). */
  listMemories(): Promise<MemoryRow[]>;
  saveMemory(coupleId: string, id: string, body: Sealed, photo: string | null, isNew: boolean): Promise<void>;
  deleteMemory(id: string): Promise<void>;
  uploadPhoto(coupleId: string, photoId: string, bytes: Uint8Array<ArrayBuffer>): Promise<string>;
  downloadPhoto(path: string): Promise<Uint8Array<ArrayBuffer>>;
  deletePhotos(paths: string[]): Promise<void>;

  /** Notificaciones push (solo con servidor). */
  readonly pushAvailable: boolean;
  pushPublicKey(): Promise<string>;
  savePushSubscription(sub: PushSub, daily: boolean): Promise<void>;
  getPushSubscription(endpoint: string): Promise<{ daily: boolean } | null>;
  deletePushSubscription(endpoint: string): Promise<void>;
  pushTest(): Promise<number>;

  /** Avisos en vivo entre los dos (p. ej. "ya respondí"). */
  subscribe(coupleId: string, onEvent: (event: string, from: string) => void): Unsubscribe;
  notify(coupleId: string, event: string): Promise<void>;
}
