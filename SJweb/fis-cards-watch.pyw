# The Windows task «SIE FIS cards» (py -m sie.cards_watch --install): the FIS cards list from the
# download folder to the local DB and the server, without a window. See sie/cards_watch.py.
import os
import sys

root = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, root)
os.chdir(root)

from sie import cards_watch  # noqa: E402

sys.exit(cards_watch.main([]))
