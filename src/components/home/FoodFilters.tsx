
import "./FoodFilters.css";

type FoodFiltersProps = {
  categories: string[];
  selectedCategory: string;
  onCategoryChange: (category: string) => void;
};

function FoodFilters({
  categories,
  selectedCategory,
  onCategoryChange,
}: FoodFiltersProps) {
  return (
    <div className="food-filters">
      {["All", ...categories].map((category) => (
        <button
          key={category}
          type="button"
          className={
            selectedCategory === category ? "filter-btn active" : "filter-btn"
          }
          onClick={() => onCategoryChange(category)}
        >
          {category}
        </button>
      ))}
    </div>
  );
}

export default FoodFilters;
