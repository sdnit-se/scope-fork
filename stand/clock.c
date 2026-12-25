// Moves the clock of the program that it is loaded into, by what the file CLOCK says at the moment: so many seconds, such as `-60`, or days, such as
// `+3d`. Time goes on as it does, and programs that read the same file agree. Blood itself keeps to the real time, or it would take all that
// anybody has built for old, and only what it starts is moved.
//
// libfaketime gives the real time to a signal that comes while a program waits. PostgreSQL then ends no question that takes too long where its
// clock is ahead, and where it is behind it hangs up on somebody who has just come.
#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <stdatomic.h>
#include <stdlib.h>
#include <string.h>
#include <sys/syscall.h>
#include <sys/time.h>
#include <time.h>
#include <unistd.h>

static long ahead(void) {
  static atomic_long looked, says;
  struct timespec t;
  syscall(SYS_clock_gettime, CLOCK_MONOTONIC, &t);
  long now = t.tv_sec * 10 + t.tv_nsec / 100000000 + 1;
  if (looked == now) return says;
  char text[32] = "", *unit;
  const char *path = getenv("CLOCK");
  int file = path && strcmp(program_invocation_short_name, "blood") ? open(path, O_RDONLY | O_CLOEXEC) : -1;
  if (file < 0) return says;
  long length = read(file, text, sizeof text - 1);
  close(file);
  // While somebody writes it there may be nothing in it.
  if (length <= 0) return says;
  long much = strtol(text, &unit, 10);
  says = *unit == 'd' ? much * 86400 : much;
  looked = now;
  return says;
}

int clock_gettime(clockid_t which, struct timespec *t) {
  int kept = errno, bad = syscall(SYS_clock_gettime, which, t);
  if (bad || (which != CLOCK_REALTIME && which != CLOCK_REALTIME_COARSE)) return bad;
  t->tv_sec += ahead();
  errno = kept;
  return 0;
}

int gettimeofday(struct timeval *restrict t, void *restrict zone) {
  struct timespec now;
  clock_gettime(CLOCK_REALTIME, &now);
  *t = (struct timeval){now.tv_sec, now.tv_nsec / 1000};
  return 0;
}

time_t time(time_t *t) {
  struct timespec now;
  clock_gettime(CLOCK_REALTIME, &now);
  if (t) *t = now.tv_sec;
  return now.tv_sec;
}
