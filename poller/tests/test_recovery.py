from modbus_poller.poller import Poller
from modbus_poller.quality import DeviceState


class _Conn(dict):
    pass


class _Device:
    def __init__(self, transport):
        self.id = 1
        self.key = "dev-1"
        self.transport = transport
        self.connection = _Conn(port="", unit_id=1)
        self.poll_interval_ms = 2000
        self.tags = []


class _Writer:
    def __init__(self):
        self.status_calls = 0

    def write_device_status(self, *a, **k):
        self.status_calls += 1

    def write_device_row(self, *a, **k):
        pass

    def publish_status(self, *a, **k):
        pass


class _Client:
    def __init__(self):
        self.closed = False

    def close(self):
        self.closed = True


def _poller():
    return Poller(config_store=None, writer=_Writer())


def test_failed_poll_drops_cached_client_so_a_replug_reopens_the_port():
    poller = _poller()
    device = _Device("rtu")
    client = _Client()
    poller._clients[device.id] = (("rtu", ()), client)

    poller._on_failure(device, DeviceState(2000), 0.0, timeout=True, reason="no reply")

    assert device.id not in poller._clients
    assert client.closed


def test_sim_client_is_kept_on_failure():
    poller = _poller()
    device = _Device("sim")
    client = _Client()
    poller._clients[device.id] = (("sim", ()), client)

    poller._on_failure(device, DeviceState(2000), 0.0, timeout=True, reason="fault_silent")

    assert poller._clients.get(device.id) is not None
    assert not client.closed
