import styles from './ConnectList.module.scss';

export default function ConnectList({ id, heading, links }) {
  return (
    <section aria-labelledby={id} className={styles.connect}>
      <h2 id={id} className={styles.heading}>{heading}</h2>
      <ul className={styles.links}>
        {links.map(({ name, handle, href }) => (
          <li key={href}>
            <a href={href}>{name}</a>
            {','} <span className={styles.handle}>{handle}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
