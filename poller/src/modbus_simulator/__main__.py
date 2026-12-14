"""Standalone Modbus RTU simulator CLI.

Example::

    python -m modbus_simulator --profile config/devices/amc72l-bench.yaml --behavior normal
    python -m modbus_simulator --profile config/devices/humidity-bench.yaml --load 4
"""

import argparse
import signal
import sys
import time

from .profile import SimProfile
from .server import SimDevice

BEHAVIORS = [
    "normal",
    "load_steps",
    "fault_stuck",
    "fault_silent",
    "fault_garbage",
    "fault_scaling",
]


def parse_args(argv=None):
    parser = argparse.ArgumentParser(prog="modbus_simulator")
    parser.add_argument("--profile", required=True, help="device profile YAML path")
    parser.add_argument("--behavior", default="normal", choices=BEHAVIORS)
    parser.add_argument("--load", type=int, default=1, help="number of virtual devices")
    parser.add_argument("--baud", type=int, default=9600)
    parser.add_argument("--seed", type=int, default=None)
    return parser.parse_args(argv)


def main(argv=None):
    args = parse_args(argv)
    profile = SimProfile(args.profile)
    devices = []
    for i in range(args.load):
        unit_id = profile.unit_id + i
        seed = None if args.seed is None else args.seed + i
        device = SimDevice(
            profile, behavior=args.behavior, unit_id=unit_id, baud=args.baud, seed=seed
        )
        device.start()
        devices.append(device)
        if args.load > 1:
            print(f"{unit_id}\t{device.client_port}", flush=True)
        else:
            print(device.client_port, flush=True)

    stop = False

    def _handler(signum, _frame):
        nonlocal stop
        stop = True

    signal.signal(signal.SIGINT, _handler)
    signal.signal(signal.SIGTERM, _handler)

    try:
        while not stop:
            time.sleep(0.5)
    finally:
        for device in devices:
            device.stop()
    return 0


if __name__ == "__main__":
    sys.exit(main())
