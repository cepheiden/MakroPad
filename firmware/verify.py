"""Check the actual SDCC image against the exported profiles and USB format."""
import re
import sys
from pathlib import Path

image = Path('MakroPad-RGB.bin').read_bytes()
mapping = Path('MakroPad-RGB.map').read_text()
assert 0 < len(image) <= 0x3800 and image[0] == 2, 'invalid size or reset vector'
def at(symbol):
    addr = re.search(r'^C:\s+([0-9A-Fa-f]+)\s+_' + symbol + r'\s', mapping, re.M)
    return image[int(addr[1],16):]

dev = at('DevDescr')
assert dev[8:14] == bytes.fromhex('89 11 90 88 02 01')
cfg = at('CfgDescr')
assert cfg[:5] == bytes([9,2,66,0,2])
for offset, ep, size in [(27,0x81,16),(52,0x82,32),(59,0x02,32)]:
    assert cfg[offset:offset+7] == bytes([7,5,ep,3,size,0,1])
for offset, name in [(25,'KbdReportDescr'), (50,'VendorReportDescr')]:
    length = int.from_bytes(cfg[offset:offset+2], 'little')
    assert at(name+'Len')[0] == length and at(name)[length-1] == 0xc0
rows = re.findall(r'\{([0-9,]+)\}', Path('profiles.h').read_text())
profiles = bytes(int(x) for row in rows for x in row.split(','))
assert len(profiles)==264 and profiles in image
if '--public' in sys.argv:
    expected = b''.join(bytes([1, 0, code]) + bytes(8) for code in range(104, 110))
    expected += b'\x80\xea' + bytes(9) + b'\x80\xe9' + bytes(9)
    assert profiles == expected * 3, 'unexpected binding in public firmware'
    print('Public profile verified: F13-F18 and volume down/up on each layer.')
assert bytes([0,0,32,32,0,0,32,32,32]) in image
print('Image verified: USB descriptors, all 24 slots and RGB values.')
