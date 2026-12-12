// The pretend visit to the website that a rule test runs in.
export const request = {
  headers: new Headers(),
  refreshedTags: [] as string[], // which saved page parts the code asked to refresh
  afterwards: [] as (() => unknown)[], // work saved for after the answer was sent (emails…)
  reset() {
    this.headers = new Headers({ "x-forwarded-for": "198.51.100.1" });
    this.refreshedTags = [];
    this.afterwards = [];
  },
  /** Run the saved work now, like Next.js does once the visitor has their answer. */
  async finish() {
    const work = this.afterwards;
    this.afterwards = [];
    for (const w of work) await w();
  },
};
