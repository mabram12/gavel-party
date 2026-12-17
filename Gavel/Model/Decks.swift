import Foundation

/// A ready-made list of options for a common group decision.
struct Deck: Identifiable, Hashable {
    let id: String
    let name: String
    let emoji: String
    let question: String
    let options: [String]
    let isPremium: Bool

    static let all: [Deck] = [
        Deck(id: "food", name: "Where to eat", emoji: "🍔",
             question: "Where should we eat?",
             options: ["Pizza", "Sushi", "Burgers", "Tacos", "Thai", "Indian"],
             isPremium: false),
        Deck(id: "movies", name: "Movie night", emoji: "🍿",
             question: "What should we watch?",
             options: ["Comedy", "Horror", "Action", "Rom-com", "Documentary", "Animated"],
             isPremium: false),
        Deck(id: "date", name: "Date night", emoji: "💘",
             question: "What's the date tonight?",
             options: ["Cook together", "Fancy dinner", "Mini golf", "Cinema", "Picnic", "Arcade", "Karaoke"],
             isPremium: true),
        Deck(id: "weekend", name: "Weekend plans", emoji: "🗺️",
             question: "What are we doing this weekend?",
             options: ["Beach day", "Hike", "Theme park", "Museum", "House party", "Road trip", "Lazy day in"],
             isPremium: true),
        Deck(id: "takeout", name: "Takeout cuisines", emoji: "🥡",
             question: "What are we ordering?",
             options: ["Chinese", "Pizza", "Korean BBQ", "Fried chicken", "Mexican", "Mediterranean", "Ramen", "Poke"],
             isPremium: true),
        Deck(id: "games", name: "Game night", emoji: "🎲",
             question: "What are we playing?",
             options: ["Board game", "Video games", "Cards", "Charades", "Trivia", "Mafia"],
             isPremium: true),
        Deck(id: "holiday", name: "Holiday destination", emoji: "✈️",
             question: "Where's the group trip?",
             options: ["City break", "Beach resort", "Ski trip", "Camping", "Festival", "Cruise"],
             isPremium: true)
    ]
}
