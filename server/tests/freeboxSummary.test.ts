// Compact Freebox summary served to API tokens: keeps line and health, drops identifiers
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeFreebox } from '../utils/freeboxSummary.js';

test('summarizeFreebox keeps line state, public IPs and health, drops serial and MAC', () => {
    const out = summarizeFreebox(
        { state: 'up', media: 'ftth', type: 'ethernet', ipv4: '203.0.113.7', ipv6: '2001:db8::1', rate_down: 1200, bandwidth_down: 8000000000 },
        { box_model_name: 'Freebox Ultra', firmware_version: '4.9.4', uptime_val: 86400, serial: 'X', mac: 'M',
          sensors: [{ id: 'temp_cpu0', name: 'CPU 0', value: 52 }, { id: 'bad', value: 'n/a' }], fans: [{ id: 'fan0', name: 'Ventilateur', value: 1800 }] });
    assert.equal(out.connection.state, 'up');
    assert.equal(out.connection.bandwidth_down, 8000000000);
    assert.equal(out.connection.ipv4, '203.0.113.7');
    assert.equal(out.connection.ipv6, '2001:db8::1');
    assert.equal(out.system.model, 'Freebox Ultra');
    assert.deepEqual(out.system.sensors, [{ id: 'temp_cpu0', name: 'CPU 0', value: 52 }]);
    const s = JSON.stringify(out);
    for (const leak of ['"serial"', '"mac"']) assert.equal(s.includes(leak), false, leak);
});

test('summarizeFreebox tolerates missing data', () => {
    const out = summarizeFreebox(null, undefined);
    assert.equal(out.connection.state, null);
    assert.deepEqual(out.system.sensors, []);
});

test('summarizeFreebox reports a firmware update from the blog check, null when unknown', () => {
    const sys = { firmware_version: '4.9.4' };
    const outdated = summarizeFreebox(null, sys, '4.9.16');
    assert.equal(outdated.system.latest_firmware, '4.9.16');
    assert.equal(outdated.system.update_available, true);
    assert.equal(summarizeFreebox(null, sys, '4.9.4').system.update_available, false);
    const unknown = summarizeFreebox(null, sys);
    assert.equal(unknown.system.latest_firmware, null);
    assert.equal(unknown.system.update_available, null);
});
