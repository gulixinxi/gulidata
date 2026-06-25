"""resource detection module for cross-platform system"""
import platform
import subprocess
import re
import json
import os
from typing import Dict, Any, Optional
from dataclasses import dataclass, asdict


@dataclass
class ResourceProfile:
    gpu: Dict[str, Any]
    cpu: Dict[str, Any]
    memory: Dict[str, Any]
    disk: Dict[str, Any]
    network: Dict[str, Any]

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


class ResourceDetector:
    def get_resource_profile(self) -> ResourceProfile:
        return ResourceProfile(gpu=self._detect_gpu(), cpu=self._detect_cpu(), memory=self._detect_memory(), disk=self._detect_disk(), network=self._detect_network())

    def _detect_gpu(self) -> Dict[str, Any]:
        if platform.system() == "Windows": return self._detect_gpu_windows()
        elif platform.system() == "Darwin": return self._detect_gpu_macos()
        return self._detect_gpu_linux()

    def _detect_gpu_windows(self) -> Dict[str, Any]:
        r = {"present": False, "name": "", "memoryGB": 0.0}
        virtual_adapter_markers = (
            "remote display",
            "virtual display",
            "oray",
            "idd",
            "mirror",
            "microsoft basic",
            "gameviewer",
        )

        def is_physical_adapter(name: str) -> bool:
            normalized = name.lower()
            return bool(name) and not any(marker in normalized for marker in virtual_adapter_markers)

        try:
            out = subprocess.check_output("nvidia-smi --query-gpu=name,memory.total --format=csv,noheader,nounits", shell=True, text=True, encoding="utf-8", errors="replace", timeout=5)
            if out.strip():
                pts = out.strip().split(",")
                if len(pts) >= 2: r["present"], r["name"], r["memoryGB"] = True, pts[0].strip(), float(pts[1].strip()) / 1024
                elif len(pts) == 1: r["present"], r["name"] = True, pts[0].strip()
            return r
        except: pass
        try:
            script = (
                "Get-ChildItem 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\"
                "{4d36e968-e325-11ce-bfc1-08002be10318}' -ErrorAction SilentlyContinue | "
                "ForEach-Object { Get-ItemProperty $_.PSPath -ErrorAction SilentlyContinue } | "
                "Select-Object DriverDesc,'HardwareInformation.qwMemorySize' | ConvertTo-Json -Compress"
            )
            result = subprocess.run(
                ["powershell", "-NoProfile", "-Command", script],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=5,
            )
            out = result.stdout
            adapters = json.loads(out) if out.strip() else []
            if isinstance(adapters, dict):
                adapters = [adapters]
            physical = [item for item in adapters if is_physical_adapter(str(item.get("DriverDesc", "")))]
            if physical:
                best = max(physical, key=lambda item: int(item.get("HardwareInformation.qwMemorySize") or 0))
                r["present"], r["name"] = True, str(best.get("DriverDesc", ""))
                memory_bytes = int(best.get("HardwareInformation.qwMemorySize") or 0)
                if memory_bytes:
                    r["memoryGB"] = memory_bytes / (1024**3)
                return r
        except: pass
        try:
            out = subprocess.check_output("powershell -Command \"Get-WmiObject Win32_VideoController | Select-Object -Property Name,AdapterRAM | ConvertTo-Json\"", shell=True, text=True, encoding="utf-8", errors="replace", timeout=5)
            if out.strip():
                adapters = json.loads(out)
                if isinstance(adapters, dict): adapters = [adapters]
                physical = [item for item in adapters if is_physical_adapter(str(item.get("Name", "")))]
                if not physical: return r
                d = max(physical, key=lambda item: int(item.get("AdapterRAM") or 0))
                r["present"], r["name"] = True, d.get("Name", "")
                ar = d.get("AdapterRAM", 0)
                if ar: r["memoryGB"] = ar / (1024**3)
            return r
        except: pass
        try:
            out = subprocess.check_output("wmic path win32_VideoController get name,adapterram", shell=True, text=True, encoding="utf-8", errors="replace", timeout=5)
            pts = out.strip().split("\n")
            if len(pts) >= 2:
                gp = pts[1].split()
                if gp: r["present"], r["name"] = True, gp[0]
                if len(gp) >= 2: r["memoryGB"] = int(gp[1]) / (1024**3)
            return r
        except: pass
        return r
    def _detect_gpu_macos(self) -> Dict[str, Any]:
        r = {"present": False, "name": "", "memoryGB": 0.0}
        try:
            out = subprocess.check_output("system_profiler SPDisplaysDataType -json", shell=True, text=True, encoding="utf-8", errors="replace", timeout=5)
            if out.strip():
                d = json.loads(out); gpus = d.get("SPDisplaysDataType", [])
                if gpus:
                    g = gpus[0]; r["present"] = True; r["name"] = g.get("sppci_model", "")
                    v = g.get("spdisplays_vram", "")
                    if "MB" in v: r["memoryGB"] = float(v.replace("MB", "")) / 1024
                    elif "GB" in v: r["memoryGB"] = float(v.replace("GB", ""))
        except: pass
        return r

    def _detect_gpu_linux(self) -> Dict[str, Any]:
        r = {"present": False, "name": "", "memoryGB": 0.0}
        try:
            out = subprocess.check_output("nvidia-smi --query-gpu=name,memory.total --format=csv,noheader,nounits", shell=True, text=True, encoding="utf-8", errors="replace", timeout=5)
            if out.strip():
                pts = out.strip().split(",")
                if len(pts) >= 2: r["present"], r["name"], r["memoryGB"] = True, pts[0].strip(), float(pts[1].strip()) / 1024
                elif len(pts) == 1: r["present"], r["name"] = True, pts[0].strip()
        except: pass
        if not r["present"]:
            try:
                out = subprocess.check_output("lspci | grep -i vga", shell=True, text=True, encoding="utf-8", errors="replace", timeout=5)
                if out.strip(): r["present"], r["name"] = True, out.strip()
            except: pass
        return r
    def _detect_cpu(self) -> Dict[str, Any]:
        return {"cores": os.cpu_count() or 0, "loadPercent": None}

    def _detect_memory(self) -> Dict[str, Any]:
        r = {"totalGB": None, "availableGB": None}
        try: r["totalGB"] = os.totalmem() / (1024**3)
        except: pass
        try:
            import psutil
            vm = psutil.virtual_memory(); r["availableGB"] = vm.available / (1024**3)
            if r["totalGB"] is None: r["totalGB"] = vm.total / (1024**3)
        except: pass
        return r

    def _detect_disk(self) -> Dict[str, Any]:
        r = {"freeGB": None}
        try:
            import psutil
            r["freeGB"] = psutil.disk_usage(os.getcwd()).free / (1024**3)
        except ImportError:
            if platform.system() == "Windows":
                try:
                    out = subprocess.check_output("wmic logicaldisk where " + chr(34) + "DeviceID=" + chr(39) + "C:" + chr(39) + chr(34) + " get FreeSpace", shell=True, text=True, encoding="utf-8", errors="replace", timeout=5)
                    pts = out.strip().split(chr(92) + "n")
                    if len(pts) >= 2: r["freeGB"] = int(pts[1].strip()) / (1024**3)
                except: pass
            else:
                try:
                    out = subprocess.check_output("df -BG / | tail -1 | awk " + chr(34) + "{print }" + chr(34), shell=True, text=True, encoding="utf-8", errors="replace", timeout=5)
                    r["freeGB"] = float(out.strip().replace("G", ""))
                except: pass
        except: pass
        return r

    def _detect_network(self) -> Dict[str, Any]:
        return {"pingMs": None, "downMbps": None}


def get_resource_profile() -> ResourceProfile:
    return ResourceDetector().get_resource_profile()
