import csv
import random


MONTHS = (
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
)


def monthly_random_finances(min_value, max_value):
    """Create one random income and expense entry for each month."""
    finances = []
    for month in MONTHS:
        income = random.randint(min_value, max_value)
        expense = random.randint(min_value, max_value)
        finances.append({
            "month": month,
            "income": income,
            "expense": expense,
            "savings": income - expense,
        })
    return finances


def get_limits():
    """Keep asking until both limits are valid non-negative whole numbers."""
    while True:
        min_text = input("Minimum value [10]: ").strip()
        max_text = input("Maximum value [5000]: ").strip()

        try:
            min_value = 10 if not min_text else int(min_text)
            max_value = 5000 if not max_text else int(max_text)
        except ValueError:
            print("Please enter whole numbers, or press Enter to use the defaults.")
            continue

        if min_value < 0 or max_value < 0:
            print("Values cannot be negative. Please try again.")
        elif min_value > max_value:
            print("The minimum cannot be higher than the maximum. Please try again.")
        else:
            return min_value, max_value


def format_usd(amount):
    if amount < 0:
        return f"-${abs(amount):,}"
    return f"${amount:,}"


def print_table(finances):
    headers = ("Month", "Income (USD)", "Expense (USD)", "Savings (USD)")
    table_rows = [
        (
            entry["month"],
            format_usd(entry["income"]),
            format_usd(entry["expense"]),
            format_usd(entry["savings"]),
        )
        for entry in finances
    ]
    widths = [
        max(len(headers[index]), *(len(row[index]) for row in table_rows))
        for index in range(len(headers))
    ]
    divider = "+" + "+".join("-" * (width + 2) for width in widths) + "+"

    print(divider)
    print("| " + " | ".join(headers[i].ljust(widths[i]) for i in range(len(headers))) + " |")
    print(divider)
    for row in table_rows:
        print("| " + " | ".join(row[i].rjust(widths[i]) for i in range(len(row))) + " |")
    print(divider)


def save_csv(finances):
    with open("finances.csv", "w", newline="", encoding="utf-8") as csv_file:
        writer = csv.DictWriter(
            csv_file,
            fieldnames=("month", "income", "expense", "savings"),
        )
        writer.writeheader()
        writer.writerows(finances)


def main():
    min_value, max_value = get_limits()
    finances = monthly_random_finances(min_value, max_value)

    print()
    print_table(finances)

    total_income = sum(entry["income"] for entry in finances)
    total_expense = sum(entry["expense"] for entry in finances)
    total_savings = sum(entry["savings"] for entry in finances)
    highest_savings = max(entry["savings"] for entry in finances)
    lowest_savings = min(entry["savings"] for entry in finances)
    highest_months = [
        entry["month"] for entry in finances
        if entry["savings"] == highest_savings
    ]
    lowest_months = [
        entry["month"] for entry in finances
        if entry["savings"] == lowest_savings
    ]

    print(f"\nTotal income:   {format_usd(total_income)}")
    print(f"Total expense:  {format_usd(total_expense)}")
    print(f"Total savings:  {format_usd(total_savings)}")
    print(f"Highest savings: {', '.join(highest_months)} ({format_usd(highest_savings)})")
    print(f"Lowest savings:  {', '.join(lowest_months)} ({format_usd(lowest_savings)})")

    save_csv(finances)
    print("\nMonthly data saved to finances.csv")


if __name__ == "__main__":
    main()
