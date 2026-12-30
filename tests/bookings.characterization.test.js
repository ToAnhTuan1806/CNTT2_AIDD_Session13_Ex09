import {after, before, describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {startServer} from './server-helper.js';

function localIsoDate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

describe('Booking API characterization tests (existing behavior)', () => {
  let server;

  before(async () => {
    server = await startServer();
  });

  after(async () => {
    await server.stop();
  });

  const postBooking = (payload) =>
    server.api('/api/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

  it('GET /api/rooms omits bookedSlots without date, and sorts booked-only slots with date', async () => {
    const plain = await server.api('/api/rooms');
    assert.equal(plain.status, 200);
    assert.deepEqual(
      plain.body.map((r) => r.id),
      [1, 2, 3],
    );
    assert.equal('bookedSlots' in plain.body[0], false);

    // Create two bookings out of order plus one cancelled booking on the same day.
    const date = '2032-06-10';
    assert.equal(
      (await postBooking({roomId: 1, owner: 'Nam', title: 'Chiều', date, startTime: '14:00', endTime: '15:00'})).status,
      201,
    );
    assert.equal(
      (await postBooking({roomId: 1, owner: 'Nam', title: 'Sáng', date, startTime: '08:00', endTime: '09:00'})).status,
      201,
    );
    assert.equal(
      (await postBooking({roomId: 1, owner: 'Nam', title: 'Sẽ hủy', date, startTime: '10:00', endTime: '11:00'})).status,
      201,
    );
    const createdCancel = (await server.api('/api/bookings?owner=Nam')).body.find(
      (b) => b.title === 'Sẽ hủy' && b.date === date,
    );
    assert.equal((await server.api(`/api/bookings/${createdCancel.id}/cancel`, {method: 'PATCH'})).status, 200);

    const enriched = await server.api(`/api/rooms?date=${date}`);
    assert.equal(enriched.status, 200);
    const room1 = enriched.body.find((r) => r.id === 1);
    const room2 = enriched.body.find((r) => r.id === 2);
    assert.deepEqual(room1.bookedSlots, [
      {startTime: '08:00', endTime: '09:00'},
      {startTime: '14:00', endTime: '15:00'},
    ]);
    assert.deepEqual(room2.bookedSlots, []);
  });

  it('GET /api/bookings filters by owner and sorts by date, startTime, id', async () => {
    const all = await server.api('/api/bookings');
    assert.equal(all.status, 200);
    const owners = new Set(all.body.map((b) => b.owner));
    assert.equal(owners.has('Nam'), true);
    assert.equal(owners.has('Hà'), true);

    const haOnly = await server.api('/api/bookings?owner=H%C3%A0');
    assert.equal(haOnly.status, 200);
    assert.ok(haOnly.body.length >= 1);
    assert.equal(
      haOnly.body.every((b) => b.owner === 'Hà'),
      true,
    );

    const unknown = await server.api('/api/bookings?owner=KhongTonTai');
    assert.equal(unknown.status, 200);
    assert.deepEqual(unknown.body, []);

    for (let i = 1; i < all.body.length; i += 1) {
      const prev = all.body[i - 1];
      const curr = all.body[i];
      const prevKey = `${prev.date} ${prev.startTime} ${String(prev.id).padStart(6, '0')}`;
      const currKey = `${curr.date} ${curr.startTime} ${String(curr.id).padStart(6, '0')}`;
      assert.equal(prevKey <= currKey, true);
    }
  });

  it('POST /api/bookings rejects invalid weeks values and all-weeks-conflict recurring bookings', async () => {
    for (const weeks of [13, 2.5, undefined]) {
      const res = await postBooking({
        roomId: 2,
        owner: 'Nam',
        title: 'Tuần không hợp lệ',
        date: '2032-07-01',
        startTime: '09:00',
        endTime: '10:00',
        repeatWeekly: true,
        weeks,
      });
      assert.equal(res.status, 400);
      assert.equal(res.body.error, 'Số tuần lặp phải là số nguyên từ 2 đến 12');
    }

    assert.equal(
      (await postBooking({roomId: 2, owner: 'Hà', title: 'Chặn 1', date: '2032-07-01', startTime: '09:00', endTime: '10:00'})).status,
      201,
    );
    assert.equal(
      (await postBooking({roomId: 2, owner: 'Hà', title: 'Chặn 2', date: '2032-07-08', startTime: '09:00', endTime: '10:00'})).status,
      201,
    );

    const allConflict = await postBooking({
      roomId: 2,
      owner: 'Nam',
      title: 'Trùng hết',
      date: '2032-07-01',
      startTime: '09:00',
      endTime: '10:00',
      repeatWeekly: true,
      weeks: 2,
      skipConflicts: true,
    });
    assert.equal(allConflict.status, 409);
    assert.equal(allConflict.body.error, 'Tất cả các tuần được chọn đều đã có lịch đặt');
  });

  it('POST/PATCH cancel edge cases keep current behavior (empty body, re-cancel, unknown scope, past following)', async () => {
    const date = '2032-08-05';
    assert.equal(
      (await postBooking({roomId: 3, owner: 'Nam', title: 'Hủy bằng POST', date, startTime: '09:00', endTime: '10:00'})).status,
      201,
    );
    const created = (await server.api('/api/bookings?owner=Nam')).body.find(
      (b) => b.title === 'Hủy bằng POST' && b.date === date,
    );

    const postCancel = await server.api(`/api/bookings/${created.id}/cancel`, {method: 'POST'});
    assert.equal(postCancel.status, 200);
    assert.deepEqual(postCancel.body, {
      ok: true,
      id: created.id,
      status: 'cancelled',
      cancelledIds: [created.id],
    });

    const repeatCancel = await server.api(`/api/bookings/${created.id}/cancel`, {method: 'PATCH'});
    assert.equal(repeatCancel.status, 200);
    assert.deepEqual(repeatCancel.body, {
      ok: true,
      id: created.id,
      status: 'cancelled',
      cancelledIds: [],
    });

    const seriesRes = await postBooking({
      roomId: 3,
      owner: 'Nam',
      title: 'Chuỗi thử scope lạ',
      date: '2032-08-12',
      startTime: '10:00',
      endTime: '11:00',
      repeatWeekly: true,
      weeks: 2,
    });
    assert.equal(seriesRes.status, 201);
    const seriesItems = (await server.api('/api/bookings?owner=Nam')).body.filter(
      (b) => b.seriesId === seriesRes.body.seriesId,
    );
    const unknownScope = await server.api(`/api/bookings/${seriesItems[0].id}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({scope: 'all'}),
    });
    assert.equal(unknownScope.status, 200);
    assert.deepEqual(unknownScope.body.cancelledIds, [seriesItems[0].id]);

    const pastSeries = await postBooking({
      roomId: 3,
      owner: 'Nam',
      title: 'Chuỗi quá khứ',
      date: localIsoDate(-14),
      startTime: '09:00',
      endTime: '10:00',
      repeatWeekly: true,
      weeks: 2,
    });
    assert.equal(pastSeries.status, 201);
    const pastItems = (await server.api('/api/bookings?owner=Nam')).body.filter(
      (b) => b.seriesId === pastSeries.body.seriesId,
    );
    const pastCancel = await server.api(`/api/bookings/${pastItems[0].id}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({scope: 'following'}),
    });
    assert.equal(pastCancel.status, 409);
    assert.equal(pastCancel.body.error, 'Không thể hủy lịch đã bắt đầu hoặc đã qua');
  });

  it('reschedule validates broken JSON, returns updated times, persists, and allows cancelled slot reuse', async () => {
    const date = '2032-09-01';
    assert.equal(
      (await postBooking({roomId: 1, owner: 'Nam', title: 'Đổi vào chỗ đã hủy', date, startTime: '09:00', endTime: '10:00'})).status,
      201,
    );
    assert.equal(
      (await postBooking({roomId: 1, owner: 'Hà', title: 'Chỗ đã hủy', date, startTime: '13:00', endTime: '14:00'})).status,
      201,
    );
    const bookings = (await server.api('/api/bookings')).body.filter((b) => b.date === date);
    const target = bookings.find((b) => b.title === 'Đổi vào chỗ đã hủy');
    const cancelledSlot = bookings.find((b) => b.title === 'Chỗ đã hủy');

    const badJson = await server.api(`/api/bookings/${target.id}/reschedule`, {
      method: 'PATCH',
      body: '{bad',
    });
    assert.equal(badJson.status, 400);
    assert.equal(badJson.body.error, 'Dữ liệu không hợp lệ');

    const postMethod = await server.api(`/api/bookings/${target.id}/reschedule`, {
      method: 'POST',
      body: JSON.stringify({startTime: '13:00', endTime: '14:00'}),
    });
    assert.equal(postMethod.status, 404);
    assert.equal(postMethod.body.error, 'Không tìm thấy');

    assert.equal((await server.api(`/api/bookings/${cancelledSlot.id}/cancel`, {method: 'PATCH'})).status, 200);

    const moved = await server.api(`/api/bookings/${target.id}/reschedule`, {
      method: 'PATCH',
      body: JSON.stringify({startTime: '13:00', endTime: '14:00'}),
    });
    assert.equal(moved.status, 200);
    assert.deepEqual(moved.body, {ok: true, id: target.id, startTime: '13:00', endTime: '14:00'});

    const room1 = (await server.api(`/api/rooms?date=${date}`)).body.find((r) => r.id === 1);
    assert.deepEqual(room1.bookedSlots, [{startTime: '13:00', endTime: '14:00'}]);
  });

  it('returns 404 JSON for unknown /api routes and unsupported methods', async () => {
    const unknown = await server.api('/api/does-not-exist');
    assert.equal(unknown.status, 404);
    assert.deepEqual(unknown.body, {error: 'Không tìm thấy'});

    const unsupported = await server.api('/api/bookings/1', {method: 'DELETE'});
    assert.equal(unsupported.status, 404);
    assert.deepEqual(unsupported.body, {error: 'Không tìm thấy'});
  });
});
