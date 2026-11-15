import sys
from pathlib import Path

import click

from .project import ProjectError, load
from .run import STAGES, Stop, run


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
    try:
        run(project, until=until, approve=approve, say=click.echo)
    except ProjectError as error:
        click.echo(str(error), err=True)
        sys.exit(2)
    except Stop as stop:
        click.echo(f"\nSTOPPED: {stop}", err=True)
        sys.exit(stop.code)
