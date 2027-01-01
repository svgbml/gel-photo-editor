# get.sh DIR: waits (at most 7 minutes) until the branch results holds the numbers of this commit
S=$(git -C /home/user/measure rev-parse HEAD); for i in $(seq 28); do git -C /home/user/measure fetch -qf origin results:refs/remotes/origin/results 2>/dev/null; git -C /home/user/measure log -1 --format=%s origin/results 2>/dev/null | grep -q $S && break; sleep 15; done
git -C /home/user/measure log -1 --format=%s origin/results; mkdir -p $1; for f in compare.txt all.json; do git -C /home/user/measure show origin/results:$f > $1/$f; done; tail -n ${2:-60} $1/compare.txt
