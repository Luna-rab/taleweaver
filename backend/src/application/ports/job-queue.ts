/**
 * ポリシーが積む仕事。payload には、処理が今の状態を読むための id だけを載せ、状態の写しは載せない。
 * payload の形は kind ごとに決まっており、積む側（policies/subscriptions.ts）と処理する側だけが知る。
 */
export type JobRequest = {
  readonly kind: string;
  readonly payload: Readonly<Record<string, unknown>>;
};

/**
 * policy_jobs から拾った仕事。payload は DB から読んだままなので、処理する側が kind ごとの schema で確かめる。
 * キューで確かめないのは、合わない仕事を 1 件だけ失敗させ、ほかの仕事を拾い続けるため。
 */
export type Job = {
  readonly kind: string;
  readonly payload: unknown;
  readonly id: string;
  /** 今回の試行を含めた試行の回数。拾った時点で 1 増えている。 */
  readonly attempts: number;
};

/** 失敗した仕事をいつ試し直すか。null なら試し直さない。 */
export type JobFailure = {
  readonly error: string;
  readonly retryAfterMs: number | null;
};

/**
 * 積まれた仕事の置き場所。拾った仕事は一定の時間ほかから拾えなくなり、その間に complete も fail も
 * 呼ばれなければ（プロセスが落ちたなど）また拾える。
 */
export interface JobQueue {
  /**
   * 実行してよい仕事を limit 件まで拾う。なければ空の配列を返す。
   * 行の形（id・kind・attempts）が合わない仕事は返さず、試し直さない失敗として記録する。1 件の壊れた行で
   * ほかの仕事が止まらないようにするため。
   */
  claim(limit: number): Promise<readonly Job[]>;
  /** 終わった仕事を消す。 */
  complete(job: Job): Promise<void>;
  /** 失敗を記録する。retryAfterMs が null なら、二度と拾わない。 */
  fail(job: Job, failure: JobFailure): Promise<void>;
}
