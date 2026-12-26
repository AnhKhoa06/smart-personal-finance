import { Injectable } from '@nestjs/common';
import { filter, interval, map, merge, Observable, Subject } from 'rxjs';

export type BankSyncSavedPayload = {
  date: string;
  amount: number;
  type: 'expense' | 'income';
};

type BankSyncEvent = {
  userId: number;
  saved: BankSyncSavedPayload;
};

@Injectable()
export class BankSyncEventsService {
  private readonly subject = new Subject<BankSyncEvent>();

  emit(userId: number, saved: BankSyncSavedPayload) {
    this.subject.next({ userId, saved });
  }

  streamForUser(userId: number): Observable<MessageEvent> {
    const data$ = this.subject.asObservable().pipe(
      filter((ev) => ev.userId === userId),
      map((ev) => ({
        type: 'bank_sync',
        data: { saved: ev.saved },
      }) as MessageEvent),
    );

    // Giữ kết nối SSE sống qua proxy/tunnel mỗi 25 giây
    const ping$ = interval(25_000).pipe(
      map(() => ({ type: 'ping', data: '' }) as MessageEvent),
    );

    return merge(data$, ping$);
  }
}
