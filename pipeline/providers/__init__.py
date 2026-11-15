"""Provider registry. Each provider is a thin adapter so a model change is a config edit.

Voice provider:   cost(request) -> {"usd","inr"};  synthesize(request, out_wav)
Picture provider: cost(request) -> {"usd","inr"};  clip_seconds(wanted) -> seconds the
                  provider will actually deliver;  generate(request, out_mp4)
"""
from . import dryrun, fal, sarvam

VOICE = {"dryrun": dryrun.DryRunVoice, "sarvam": sarvam.SarvamVoice}
PICTURE = {"dryrun": dryrun.DryRunPicture, "fal": fal.FalPicture}


def voice(name: str, settings: dict):
    if name not in VOICE:
        raise KeyError(f"Unknown voice provider '{name}'. Available: {', '.join(VOICE)}")
    return VOICE[name](settings)


def picture(name: str, settings: dict):
    if name not in PICTURE:
        raise KeyError(f"Unknown picture provider '{name}'. Available: {', '.join(PICTURE)}")
    return PICTURE[name](settings)
