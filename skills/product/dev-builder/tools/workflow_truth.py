"""复用控制面的文档解析器，仅返回进度枚举、版本及正文位置。"""
import hashlib
from collections import Counter
import json
from pathlib import Path
import re
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[4] / "governance/sliver-core/scripts"))
from check_project_guardrails import (
    MECHANICAL_FIELD_VALUES, PLACEHOLDER_MARKERS, mapped_documents, markdown_section,
    parse_bullet_fields, section_body, split_table_row,
)
from runtime_governance_contract import _unique_fields
from validation_support import active_markdown_lines

ROLES = ("currentExecution", "devPlan", "productSpec", "manualAcceptance")
ALIASES = {
    "task": ["任务编号", "当前任务编号", "当前任务 ID", "Current Task ID"],
    "status": ["状态", "Status"], "next": ["下一步", "Resume Next Step"],
    "checkpoint": ["上次检查点", "最后检查点", "Last Checkpoint"],
    "authorization": ["实施授权与下一验收节点"], "design": ["设计依据"],
    "spec": ["规格依据"], "review": ["审查依据", "审查证据"],
    "tdd": ["TDD Stage", "TDD 阶段"], "test": ["测试判定"],
    "red": ["RED Evidence"], "green": ["GREEN Evidence"],
    "manual": ["Manual Acceptance Status", "人工验收状态"],
    "blocker": ["阻断项", "阻塞原因"],
}


def digest(data):
    return "sha256:" + hashlib.sha256(data).hexdigest()


def read_document(root, file):
    # 检查原始组件，避免 resolve() 把目录跳转折叠掉。
    target = root
    for part in file.split("/"):
        if not part or part in {".", ".."} or ":" in part or "\\" in part or part.endswith((" ", ".")):
            raise ValueError("invalid path")
        target /= part
        if target.is_symlink() or getattr(target, "is_junction", lambda: False)():
            raise ValueError("redirected document")
    if not target.is_file() or target.stat().st_nlink != 1 or target.stat().st_size > 2_000_000:
        raise ValueError("unavailable document")
    raw = target.read_bytes()
    return raw.decode("utf-8-sig"), digest(raw)


def has_design_content(value):
    # 设计决定可能很短，只排除空值、模板标记和占位内容。
    text = value.strip(" \t*`。").casefold()
    return bool(text and text not in MECHANICAL_FIELD_VALUES and text not in {"无", "暂无", "待确认"}
                and not re.fullmatch(r"\[[^\]]+\]", text)
                and not any(marker.casefold() in text for marker in PLACEHOLDER_MARKERS))


def field_refs(text, active, role, aliases):
    clean = "\n".join(line for _, line in active).replace("**", "")
    values, _, duplicates = parse_bullet_fields("#\n" + clean, aliases)
    if duplicates:
        raise ValueError("duplicate cursor field")
    refs = {}
    raw = text.splitlines()
    for number, line in active:
        if line != raw[number - 1]:
            continue
        fields, _, _ = parse_bullet_fields("#\n" + line.replace("**", ""), aliases)
        for key, value in fields.items():
            if "task" not in values and key in {"blocker", "next"} and not has_design_content(value):
                continue
            if value and values.get(key) == value and not re.fullmatch(r"\[[^\]]+\]", value):
                refs[key] = f"{role}:{number}"
    return values, refs


def acceptance(text):
    pending = []
    positions = {}
    for number, line in enumerate(text.splitlines(), 1):
        positions.setdefault(line.strip(), []).append(number)

    def add_line(line, title):
        numbers = positions.get(line.strip(), [])
        ref = f"manualAcceptance:{numbers[0]}" if len(numbers) == 1 else f"manualAcceptance#{title}"
        if ref not in pending:
            pending.append(ref)

    table = markdown_section(text, "逐项验收")
    column = None
    for line in section_body(table or "").splitlines():
        cells = split_table_row(line)
        if not cells:
            column = None
            continue
        if "人工验收" in cells:
            column = cells.index("人工验收")
            continue
        if column is None or all(re.fullmatch(r":?-+:?", value) for value in cells):
            continue
        if column >= len(cells) or cells[column].strip(" *`") not in {"用户已确认", "不适用"}:
            add_line(line, "逐项验收")
    summary = markdown_section(text, "人工验收状态")
    if summary:
        values, _, duplicates = parse_bullet_fields(summary.replace("**", ""), {"status": ["状态", "人工验收状态"]})
        if duplicates or values.get("status") not in {"用户已确认", "不适用"}:
            pending.append("manualAcceptance#人工验收状态")
    for title in ("待验收记录", "需回归复验"):
        section = markdown_section(text, title)
        if not section:
            continue
        for line in section_body(section).splitlines():
            if line.strip() in {"", "暂无。", "暂无", "无", "无。"} or line.startswith(">"):
                continue
            add_line(line, title)
    return pending


def find_evidence(docs, active, refs, lookup):
    """写入只认指定行。复盘只在原角色内匹配旧指纹，且正文必须唯一。"""
    evidence = {}
    design_body = []
    requested = set(refs)
    wanted = {role: set() for role in ROLES}
    for ref, proof in lookup:
        wanted[ref.split(":")[0]].add(proof)
    for role, lines in active.items():
        if not wanted[role] and not any(ref.startswith(role + ":") for ref in requested):
            continue
        raw = docs[role].splitlines()
        counts = Counter(line.strip() for _, line in lines)
        for number, line in lines:
            ref = f"{role}:{number}"
            if ref not in requested and not wanted[role]:
                continue
            stripped = line.strip()
            if (not stripped or line != raw[number - 1] or counts[stripped] != 1
                    or stripped.startswith(("#", ">", "暂无", "示例", "样例"))):
                continue
            proof = digest(stripped.encode())
            if ref not in requested and proof not in wanted[role]:
                continue
            evidence[ref] = proof
            if ref not in requested:
                continue
            # 设计决定和变化只能引用独立正文，排除进度字段及占位内容。
            plain = stripped.replace("**", "")
            fields, _, _ = parse_bullet_fields("#\n" + plain, ALIASES)
            body = re.sub(r"^[-*+]\s+", "", plain)
            value = re.split(r"[:：]", body, maxsplit=1)[-1]
            if not fields and not body.startswith(("示例", "样例", ">", "#")) and has_design_content(value):
                design_body.append(ref)
    return evidence, design_body


def snapshot(root, request):
    mapping = root / ".vibe-docs.json"
    if mapping.exists() or mapping.is_symlink():
        raw, manifest_hash = read_document(root, mapping.name)
        manifest = json.loads(raw, object_pairs_hook=_unique_fields)
        files, excluded = mapped_documents(root, ROLES)
        if any((root / name).resolve() in excluded for name in request["scope"]):
            raise ValueError("outside selected roles")
        if any(record.get("loadPolicy") == "never" and record["role"] in ROLES
               for record in manifest["documents"]):
            raise ValueError("restricted document")
        if read_document(root, mapping.name)[1] != manifest_hash:
            raise ValueError("mapping changed")
    else:
        files = request.get("legacy") or {}
        if set(files) - set(ROLES) or len(set(files.values())) != len(files):
            raise ValueError("ambiguous legacy paths")
        manifest_hash = digest(json.dumps(files, sort_keys=True).encode())
    docs = {}
    versions = {"mapping": manifest_hash}
    gaps = []
    for role in ROLES:
        try:
            file = files[role]
            if not file.lower().endswith(".md") or file.split("/")[0].lower() in {".git", ".vibe-coding-skills"}:
                raise ValueError("invalid document")
            docs[role], versions[role] = read_document(root, file)
            if not docs[role].strip():
                gaps.append(role)
        except (KeyError, ValueError, OSError):
            docs[role] = ""
            gaps.append(role)
    active = {role: active_markdown_lines(text) for role, text in docs.items()}
    values, refs = field_refs(docs["currentExecution"], active["currentExecution"], "currentExecution", ALIASES)
    evidence, design_body = find_evidence(docs, active, request["evidence"], request.get("lookup", []))
    task = values.get("task")
    if task is not None and not re.fullmatch(r"P\d{1,5}-T\d{1,6}|[a-zA-Z]{1,10}[-.0-9]{1,16}", task, re.ASCII):
        # 编号写错和还没有分配任务是两种情况。
        gaps.append("task")
        task = None
    status = values.get("status", "")
    stage = values.get("tdd", "")
    pending = acceptance(docs["manualAcceptance"])
    if values.get("manual") in {"待用户验收", "需回归复验"}:
        pending.append(refs.get("manual", "currentExecution"))
    if status == "blocked":
        stop = "blocked"
        if "next" in refs:
            refs["resumeNext"] = refs["next"]
        refs["next"] = refs.get("blocker", "currentExecution")
    elif pending:
        stop = "pending"
        refs["next"] = pending[0]
    else:
        stop = "reconcile"
    return {
        **refs, "task": task,
        "status": status if status in {"todo", "doing", "blocked", "done", "idle", "ready"} else None,
        "tdd": stage if stage in {"RED", "GREEN", "REFACTOR", "BASELINE", "DIRECTED-CHECK",
                                  "CONTROLLED-VISUAL", "EXCEPTION-APPROVED"} else None,
        "pending": pending, "stop": stop, "versions": versions, "gaps": gaps, "evidence": evidence,
        "designBody": design_body,
        "inputs": {**files, **({"mapping": mapping.name} if mapping.exists() else {})},
    }


if __name__ == "__main__":
    print(json.dumps(snapshot(Path(sys.argv[1]), json.loads(sys.stdin.buffer.read()))))
