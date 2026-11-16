import sys
from pathlib import Path

import click

from . import backup as backup_module
from . import release as release_module
from .project import ProjectError, load
from .run import STAGES, Stop, run
from .settings import load_settings

PROJECT = click.argument("project", type=click.Path(exists=True, file_okay=False, path_type=Path))


def _guarded(action):
    try:
        return action()
    except ProjectError as error:
        click.echo(str(error), err=True)
        sys.exit(2)
    except Stop as stop:
        click.echo(f"\nSTOPPED: {stop}", err=True)
        sys.exit(stop.code)


@click.group()
def main():
    """Video pipeline: one project.yaml in, every format out."""


@main.command()
@click.argument("project", type=click.Path(exists=True, file_okay=False, path_type=Path))
def validate(project):
    """Check a project.yaml without generating anything."""
    try:
        data = load(project)
    except ProjectError as error:
        click.echo(str(error), err=True)
        sys.exit(2)
    click.echo(f"ok: {data['title']} ({len(data['scenes'])} scenes)")


@main.command(name="run")
@click.argument("project", type=click.Path(exists=True, file_okay=False, path_type=Path))
@click.option("--until", type=click.Choice(STAGES), default="qc", help="Stop after this stage.")
@click.option("--approve", is_flag=True, help="Allow paid picture generation (still capped by the budget).")
def run_command(project, until, approve):
    """Run the pipeline. Unchanged work is reused from the cache."""
    _guarded(lambda: run(project, until=until, approve=approve, say=click.echo))


@main.command()
@PROJECT
def release(project):
    """Publish this video version as a GitHub Release with every format and checksums."""
    _guarded(lambda: release_module.release(project, say=click.echo))


@main.command(name="verify-release")
@PROJECT
def verify_release(project):
    """Restore test: download the release from GitHub and compare checksums."""
    _guarded(lambda: release_module.verify_release(project, say=click.echo))


@main.command()
@PROJECT
def resolve(project):
    """Write a DaVinci Resolve timeline (resolve/<format>/) from the last build of this video."""
    from . import resolve as resolve_module
    _guarded(lambda: resolve_module.package(project, say=click.echo))


@main.command()
def catalogue():
    """Rebuild CATALOGUE.md from the release records."""
    click.echo(f"catalogue {release_module.write_catalogue()} releases listed in CATALOGUE.md")


@main.command()
@click.option("--verify-all", is_flag=True, help="Re-read every file already at the destination and check it.")
def backup(verify_all):
    """Copy the cache and a bundle of the repository to each backup destination."""
    destinations = load_settings()["backup"]["destinations"]
    if not destinations:
        click.echo("No backup destination is set. Add one under `backup: destinations:` in config/settings.yaml.",
                   err=True)
        sys.exit(2)
    if not backup_module.backup(destinations, verify_all, say=click.echo):
        sys.exit(6)


@main.command()
@click.option("--port", default=8765, show_default=True)
@click.option("--no-browser", is_flag=True, help="Do not open the browser automatically.")
def ui(port, no_browser):
    """Open Knobly Studio, the website for this app (this computer only)."""
    from .web import serve
    click.echo(f"Knobly Studio is running at http://127.0.0.1:{port}  (close this window to stop it)")
    serve(port, open_browser=not no_browser)
