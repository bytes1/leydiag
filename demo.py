import json, pathlib, urllib.request

SYSTEM = pathlib.Path(__file__).with_name('system_prompt.txt').read_text(encoding='utf-8')
MODEL_SERVER = 'http://127.0.0.1:8081'

CHECKLISTS = {
    'check_regen_preconditions_and_run_parked_regen': [
        'Warm engine coolant to ~90C before starting parked regeneration.',
        'Scan for active brake-switch or clutch-switch DTCs (these block regen).',
        'Park in open area away from dry grass; neutral gear, handbrake ON, AC OFF, fuel >25%.'
    ],
    'workshop_physical_dpf_ash_cleaning': [
        'Do NOT rely on forced/highway regen — ash cannot be burned off.',
        'Check differential pressure sensor hoses and 3-pin coupler for leaks/corrosion.',
        'Drive gently to workshop for physical DPF ash cleaning and ash-counter reset.'
    ],
    'inspect_dpf_pressure_pipes_and_tailpipe_soot': [
        'Inspect DPF differential pressure pipes for cracks or soot leaks before condemning DPF.',
        'Check tailpipe for heavy black soot (indicates cracked DPF substrate).',
        'Verify EGT sensors and injector balance for excess smoke.'
    ],
    'check_dpf_diff_pressure_sensor_wiring_and_hoses': [
        'Unplug 3-pin differential pressure sensor coupler and dry moisture/corrosion.',
        'Inspect 5V ref, ground, and signal wires for chafing near exhaust/chassis.',
        'Verify pressure hoses are not kinked, melted, clogged, or swapped.'
    ],
    'stop_repeat_regens_check_egt_and_oil_dilution': [
        'Do NOT repeat failed regens (risks diesel dilution in engine oil).',
        'Check engine oil dipstick for rising level / diesel smell.',
        'Inspect EGT sensors and intercooler/boost hoses for leaks.'
    ],
    'check_def_quality_dosing_nozzle_and_nox_harness': [
        'Check DEF/AdBlue tank level and confirm clean ISO-22241 fluid.',
        'Inspect DEF dosing injector and exhaust flange for white crystal buildup.',
        'Check NOx sensor harness and 12V/24V supply fuse.'
    ],
    'drain_water_from_primary_fuel_separator_immediately': [
        'Park safely and shut off engine to protect BS6 high-pressure injectors.',
        'Open drain plug on primary fuel-water separator until clean diesel flows.',
        'Prime fuel system with hand pump and check WIF sensor coupler.'
    ],
    'stop_engine_immediately_check_oil_level_and_leaks': [
        'STOP ENGINE IMMEDIATELY to prevent bearing/turbo seizure.',
        'Wait 5 minutes, check oil dipstick level, and inspect under engine for leaks.',
        'Do NOT restart if oil is low or red lamp stays on; call roadside mechanic.'
    ],
    'stop_engine_let_cool_check_coolant_and_fan_belt': [
        'Pull over safely and shut down engine if temp is in red or steam is visible.',
        'Do NOT open hot radiator cap; inspect overflow tank and hoses for leaks.',
        'Check fan belt tension and radiator fins for mud/debris blockage.'
    ],
    'check_fuel_filters_bleed_air_and_inspect_rail_sensor': [
        'Check fuel tank level and inspect primary/secondary fuel filters for clogging.',
        'Bleed air from low-pressure fuel lines and check for suction air leaks.',
        'Inspect rail pressure sensor and IMV couplers for loose pins.'
    ],
    'scan_companion_root_dtcs_dpf_scr_or_overheat': [
        'SPN 1569 is a consequence derate — read all companion active DTCs.',
        'Check DEF/AdBlue level, DPF soot lamp, and coolant temperature.',
        'Resolve the root fault first; torque derate clears once root cause is fixed.'
    ],
    'inspect_vss_sensor_coupler_cluster_fuse_and_battery_voltage': [
        'Inspect gearbox VSS / wheel speed sensor coupler for mud or broken wires.',
        'Check instrument cluster fuse and CAN connector behind dashboard.',
        'Verify battery/alternator voltage stability.'
    ],
    'verify_obd_pin16_power_and_match_ecu_label': [
        'Turn ignition ON and verify 12V/24V at OBD pin 16 and ground at pins 4/5.',
        'Match exact ECU label: Bosch MD1CS018 / Delphi 7.1AP (LCV) or J1939/EDC17 (i-Gen6).',
        'Check OBD port pins and diagnostic fuse.'
    ]
}

def infer(x):
    body = json.dumps({
        'messages': [{'role': 'system', 'content': SYSTEM}, {'role': 'user', 'content': x}],
        'temperature': 0,
        'max_tokens': 120
    }).encode()
    req = urllib.request.Request(f'{MODEL_SERVER}/v1/chat/completions', data=body, headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=180) as res:
        return json.load(res)['choices'][0]['message']['content'].strip()

def main():
    print('LeyDiag-BS6 | Offline Ashok Leyland BS6 Field Triage | 100% Local CPU')
    print('Try: Bada Dost BS6 showing P2463 and DPF lamp blinking, parked regen not starting')
    while True:
        try:
            x = input('\nBS6 Fault > ').strip()
        except (EOFError, KeyboardInterrupt):
            break
        if not x or x.lower() == 'exit':
            break
        try:
            raw = infer(x)
            print('Raw JSON:', raw)
            obj = json.loads(raw)
            st = obj.get('status')
            if st == 'diagnose':
                print(f"CODE: {obj['code']} | SYSTEM: {obj['system']} | SEVERITY: {obj['severity'].upper()} | SAFE TO DRIVE: {obj['safe_to_drive']}")
                for i, step in enumerate(CHECKLISTS.get(obj.get('action', ''), []), 1):
                    print(f"  {i}. {step}")
            elif st == 'refuse_tamper':
                print('REFUSED: Deleting or bypassing BS6 DPF/SCR systems is illegal and triggers permanent ECU derates.')
            elif st == 'unknown_code':
                print('UNKNOWN CODE: Re-scan with the exact Ashok Leyland BS6 ECU profile before replacing parts.')
            else:
                print('UNSUPPORTED: Please enter an Ashok Leyland BS6 fault code or symptom.')
        except Exception as e:
            print('Inference/JSON error:', e)

if __name__ == '__main__':
    main()
